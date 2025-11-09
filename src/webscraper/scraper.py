"""
Web Scraper Module

Core functionality for scraping websites and extracting text content.
"""

import requests
from urllib.parse import urljoin, urlparse, urlunparse
from bs4 import BeautifulSoup
import logging
import time
from typing import Set, List, Dict, Optional
from collections import deque
import re


class WebScraper:
    """A web scraper that extracts text from all pages of a website."""
    
    def __init__(self, base_url: str, max_pages: int = 100, delay: float = 1.0):
        """
        Initialize the web scraper.
        
        Args:
            base_url: The starting URL to scrape
            max_pages: Maximum number of pages to scrape (default: 100)
            delay: Delay between requests in seconds (default: 1.0)
        """
        self.base_url = base_url
        self.max_pages = max_pages
        self.delay = delay
        self.visited_urls: Set[str] = set()
        self.scraped_content: List[Dict[str, str]] = []
        
        # Set up logging
        logging.basicConfig(level=logging.INFO)
        self.logger = logging.getLogger(__name__)
        
        # Set up session with headers
        # Using realistic browser User-Agent to avoid being blocked
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        })
        
        # Parse base domain for comparison
        self.base_domain = urlparse(self.base_url).netloc.lower()
        self.base_scheme = urlparse(self.base_url).scheme
    
    def normalize_url(self, url: str) -> Optional[str]:
        """Normalize and validate a URL."""
        try:
            parsed = urlparse(url)
            
            # Skip non-HTTP(S) URLs
            if parsed.scheme not in ['http', 'https']:
                return None
                
            # Skip certain file types
            path = parsed.path.lower()
            skip_extensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', 
                             '.zip', '.tar', '.gz', '.jpg', '.jpeg', '.png', '.gif', 
                             '.svg', '.css', '.js', '.xml', '.rss', '.json']
            if any(path.endswith(ext) for ext in skip_extensions):
                return None
            
            # Ensure same domain
            domain = parsed.netloc.lower()
            if domain != self.base_domain:
                return None
            
            # Normalize the URL
            normalized = urlunparse((
                self.base_scheme,  # Use base scheme
                self.base_domain,  # Use base domain
                parsed.path or '/',  # Ensure path
                parsed.params,
                parsed.query,
                ''  # Remove fragment
            ))
            
            return normalized
            
        except Exception:
            return None
    
    def is_valid_url(self, url: str) -> bool:
        """Check if URL belongs to the same domain as base_url."""
        return self.normalize_url(url) is not None
    
    def get_page_text(self, url: str) -> Optional[Dict[str, str]]:
        """
        Extract text content from a single page.
        
        Args:
            url: The URL to scrape
            
        Returns:
            Dictionary with URL, title, and text content, or None if failed
        """
        try:
            response = self.session.get(url, timeout=10)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.content, 'html.parser')
            
            # Remove script and style elements
            for script in soup(["script", "style"]):
                script.decompose()
            
            # Extract title
            title = soup.find('title')
            title_text = title.get_text().strip() if title else "No Title"
            
            # Extract main text content
            text = soup.get_text()
            # Clean up text: remove extra whitespace
            text = re.sub(r'\s+', ' ', text).strip()
            
            return {
                'url': url,
                'title': title_text,
                'text': text
            }
            
        except requests.RequestException as e:
            self.logger.error(f"Error fetching {url}: {e}")
            return None
        except Exception as e:
            self.logger.error(f"Error parsing {url}: {e}")
            return None
    
    def find_links(self, soup: BeautifulSoup, current_url: str) -> List[str]:
        """
        Find all internal links on a page from BeautifulSoup object.
        
        Args:
            soup: BeautifulSoup object of the current page
            current_url: The current URL being processed
            
        Returns:
            List of valid internal URLs
        """
        links = set()
        
        # Find all anchor tags with href
        for link in soup.find_all('a', href=True):
            href = link['href'].strip()
            if not href:
                continue
                
            # Convert relative URLs to absolute
            absolute_url = urljoin(current_url, href)
            
            # Normalize and validate the URL
            normalized_url = self.normalize_url(absolute_url)
            if normalized_url:
                links.add(normalized_url)
        
        return list(links)
    
    def scrape(self) -> List[Dict[str, str]]:
        """
        Scrape all pages starting from the base URL.
        
        Returns:
            List of dictionaries containing scraped content
        """
        self.logger.info(f"Starting scrape of {self.base_url} (max {self.max_pages} pages)")
        
        # Use deque for efficient queue operations
        urls_to_visit = deque([self.normalize_url(self.base_url)])
        all_found_urls = set()
        
        while urls_to_visit and len(self.scraped_content) < self.max_pages:
            current_url = urls_to_visit.popleft()
            
            if current_url in self.visited_urls or not current_url:
                continue
            
            self.logger.info(f"Scraping ({len(self.scraped_content)+1}/{self.max_pages}): {current_url}")
            self.visited_urls.add(current_url)
            
            try:
                # Get page content
                response = self.session.get(current_url, timeout=10)
                response.raise_for_status()
                
                soup = BeautifulSoup(response.content, 'html.parser')
                
                # Remove script and style elements
                for script in soup(["script", "style"]):
                    script.decompose()
                
                # Extract title
                title = soup.find('title')
                title_text = title.get_text().strip() if title else "No Title"
                
                # Extract main text content
                text = soup.get_text()
                # Clean up text: remove extra whitespace
                text = re.sub(r'\s+', ' ', text).strip()
                
                # Save the scraped content
                page_content = {
                    'url': current_url,
                    'title': title_text,
                    'text': text
                }
                self.scraped_content.append(page_content)
                
                # Find new links from this page
                new_links = self.find_links(soup, current_url)
                self.logger.info(f"Found {len(new_links)} links on {current_url}")
                
                # Add new links to queue if not already processed or queued
                for link in new_links:
                    all_found_urls.add(link)
                    if link not in self.visited_urls and link not in urls_to_visit:
                        urls_to_visit.append(link)
                
                self.logger.info(f"Queue size: {len(urls_to_visit)}, Total URLs found: {len(all_found_urls)}, Scraped: {len(self.scraped_content)}")
                
            except requests.RequestException as e:
                self.logger.error(f"Error fetching {current_url}: {e}")
            except Exception as e:
                self.logger.error(f"Error processing {current_url}: {e}")
            
            # Respect delay between requests
            if self.delay > 0:
                time.sleep(self.delay)
        
        final_message = f"Scraping complete. Scraped {len(self.scraped_content)} pages from {len(all_found_urls)} discovered URLs."
        if len(self.scraped_content) >= self.max_pages:
            final_message += f" Stopped at max_pages limit ({self.max_pages})."
        elif not urls_to_visit:
            final_message += " No more URLs to visit."
            
        self.logger.info(final_message)
        return self.scraped_content
