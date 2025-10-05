"""
Web Scraper Module

Core functionality for scraping websites and extracting text content.
"""

import requests
from urllib.parse import urljoin, urlparse
from bs4 import BeautifulSoup
import logging
import time
from typing import Set, List, Dict, Optional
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
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (compatible; WebScraper/1.0)'
        })
    
    def is_valid_url(self, url: str) -> bool:
        """Check if URL belongs to the same domain as base_url."""
        base_domain = urlparse(self.base_url).netloc
        url_domain = urlparse(url).netloc
        return url_domain == base_domain
    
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
    
    def find_links(self, url: str) -> List[str]:
        """
        Find all internal links on a page.
        
        Args:
            url: The URL to find links from
            
        Returns:
            List of valid internal URLs
        """
        try:
            response = self.session.get(url, timeout=10)
            response.raise_for_status()
            
            soup = BeautifulSoup(response.content, 'html.parser')
            links = []
            
            for link in soup.find_all('a', href=True):
                href = link['href']
                # Convert relative URLs to absolute
                absolute_url = urljoin(url, href)
                
                # Only include valid URLs from the same domain
                if self.is_valid_url(absolute_url):
                    # Remove fragment identifiers
                    clean_url = absolute_url.split('#')[0]
                    links.append(clean_url)
            
            return list(set(links))  # Remove duplicates
            
        except requests.RequestException as e:
            self.logger.error(f"Error fetching links from {url}: {e}")
            return []
    
    def scrape(self) -> List[Dict[str, str]]:
        """
        Scrape all pages starting from the base URL.
        
        Returns:
            List of dictionaries containing scraped content
        """
        self.logger.info(f"Starting scrape of {self.base_url}")
        
        urls_to_visit = [self.base_url]
        
        while urls_to_visit and len(self.scraped_content) < self.max_pages:
            current_url = urls_to_visit.pop(0)
            
            if current_url in self.visited_urls:
                continue
            
            self.logger.info(f"Scraping: {current_url}")
            self.visited_urls.add(current_url)
            
            # Extract text from current page
            page_content = self.get_page_text(current_url)
            if page_content:
                self.scraped_content.append(page_content)
            
            # Find new links to visit
            new_links = self.find_links(current_url)
            for link in new_links:
                if link not in self.visited_urls and link not in urls_to_visit:
                    urls_to_visit.append(link)
            
            # Respect delay between requests
            time.sleep(self.delay)
        
        self.logger.info(f"Scraping complete. Found {len(self.scraped_content)} pages.")
        return self.scraped_content