"""
Web Scraper Module

Core functionality for scraping websites and extracting text content.
"""

import asyncio
import aiohttp
from urllib.parse import urljoin, urlparse, urlunparse
from bs4 import BeautifulSoup
import logging
from typing import Set, List, Dict, Optional
import re

class WebScraper:
    """A web scraper that extracts text from all pages of a website."""

    def __init__(self, base_url: str, max_pages: int = 100, delay: float = 1.0, concurrency: int = 10):
        """
        Initialize the web scraper.

        Args:
            base_url: The starting URL to scrape
            max_pages: Maximum number of pages to scrape (default: 100)
            delay: Delay between requests in seconds (default: 1.0)
            concurrency: Number of concurrent requests (default: 10)
        """
        self.base_url = base_url
        self.max_pages = max_pages
        self.delay = delay
        self.concurrency = concurrency
        self.visited_urls: Set[str] = set()
        self.scraped_content: List[Dict[str, str]] = []

        logging.basicConfig(level=logging.INFO)
        self.logger = logging.getLogger(__name__)

        self.base_domain = urlparse(self.base_url).netloc.lower()
        self.base_scheme = urlparse(self.base_url).scheme

    def normalize_url(self, url: str) -> Optional[str]:
        """Normalize and validate a URL."""
        try:
            parsed = urlparse(url)
            if parsed.scheme not in ['http', 'https']:
                return None

            path = parsed.path.lower()
            skip_extensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
                             '.zip', '.tar', '.gz', '.jpg', '.jpeg', '.png', '.gif',
                             '.svg', '.css', '.js', '.xml', '.rss', '.json']
            if any(path.endswith(ext) for ext in skip_extensions):
                return None

            if parsed.netloc.lower() != self.base_domain:
                return None

            return urlunparse((self.base_scheme, self.base_domain, parsed.path or '/',
                               parsed.params, parsed.query, ''))
        except Exception:
            return None

    def find_links(self, soup: BeautifulSoup, current_url: str) -> List[str]:
        """Find all internal links on a page."""
        links = set()
        for link in soup.find_all('a', href=True):
            href = link['href'].strip()
            if not href:
                continue
            absolute_url = urljoin(current_url, href)
            normalized_url = self.normalize_url(absolute_url)
            if normalized_url:
                links.add(normalized_url)
        return list(links)

    async def fetch_and_parse(self, session: aiohttp.ClientSession, url: str) -> Optional[Dict[str, any]]:
        """Fetch and parse a single page."""
        try:
            async with session.get(url, timeout=10) as response:
                response.raise_for_status()
                html = await response.text()
                soup = BeautifulSoup(html, 'lxml')

                for script in soup(["script", "style"]):
                    script.decompose()
                
                title = soup.find('title')
                title_text = title.get_text().strip() if title else "No Title"
                text = re.sub(r'\s+', ' ', soup.get_text()).strip()
                
                return {
                    'url': url,
                    'title': title_text,
                    'text': text,
                    'soup': soup
                }
        except Exception as e:
            self.logger.error(f"Error processing {url}: {e}")
            return None

    async def worker(self, session: aiohttp.ClientSession, queue: asyncio.Queue, semaphore: asyncio.Semaphore):
        """Worker to process URLs from the queue."""
        while len(self.scraped_content) < self.max_pages:
            url = await queue.get()
            if url in self.visited_urls:
                queue.task_done()
                continue

            async with semaphore:
                self.visited_urls.add(url)
                if len(self.scraped_content) >= self.max_pages:
                    queue.task_done()
                    break
                
                self.logger.info(f"Scraping ({len(self.scraped_content) + 1}/{self.max_pages}): {url}")
                page_data = await self.fetch_and_parse(session, url)

                if page_data:
                    self.scraped_content.append({
                        'url': page_data['url'],
                        'title': page_data['title'],
                        'text': page_data['text']
                    })

                    new_links = self.find_links(page_data['soup'], url)
                    for link in new_links:
                        if link not in self.visited_urls:
                            await queue.put(link)
                
                await asyncio.sleep(self.delay)
            queue.task_done()

    async def scrape(self) -> List[Dict[str, str]]:
        """Scrape all pages starting from the base URL."""
        self.logger.info(f"Starting scrape of {self.base_url} (max {self.max_pages} pages, {self.concurrency} workers)")
        
        queue = asyncio.Queue()
        semaphore = asyncio.Semaphore(self.concurrency)

        initial_url = self.normalize_url(self.base_url)
        if initial_url:
            await queue.put(initial_url)

        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }

        async with aiohttp.ClientSession(headers=headers) as session:
            workers = [
                asyncio.create_task(self.worker(session, queue, semaphore))
                for _ in range(self.concurrency)
            ]

            await queue.join()

            for w in workers:
                w.cancel()
            await asyncio.gather(*workers, return_exceptions=True)

        final_message = f"Scraping complete. Scraped {len(self.scraped_content)} pages."
        self.logger.info(final_message)
        return self.scraped_content
