"""
Command Line Interface Module

Provides a CLI for the web scraper tool.
"""

import argparse
import sys
import os
import asyncio
import json
from urllib.parse import urlparse
from .scraper import WebScraper
from .formatters import get_formatter

def validate_url(url: str) -> str:
    """Validate and normalize the provided URL."""
    if not url.startswith(('http://', 'https://')):
        url = 'https://' + url
    try:
        result = urlparse(url)
        if not result.netloc:
            raise argparse.ArgumentTypeError(f"Invalid URL: {url}")
        return url
    except Exception:
        raise argparse.ArgumentTypeError(f"Invalid URL: {url}")

def create_parser() -> argparse.ArgumentParser:
    """Create and configure the argument parser."""
    parser = argparse.ArgumentParser(
        description="Web Scraper - Extract text from all pages of a website",
        formatter_class=argparse.RawDescriptionHelpFormatter
    )
    
    parser.add_argument('url', type=validate_url, help='The website URL to scrape')
    parser.add_argument('--format', '-f', choices=['json', 'markdown', 'md', 'pdf'], default='json', help='Output format')
    parser.add_argument('--output-dir', '-o', default='output', help='Output directory')
    parser.add_argument('--max-pages', '-m', type=int, default=100, help='Maximum pages to scrape')
    parser.add_argument('--delay', '-d', type=float, default=1.0, help='Delay between requests')
    parser.add_argument('--concurrency', '-c', type=int, default=10, help='Concurrent requests')
    parser.add_argument('--filename', '-n', help='Output filename (without extension)')
    parser.add_argument('--verbose', '-v', action='store_true', help='Enable verbose logging')
    parser.add_argument('--json-output', action='store_true', help='Output scraped data as JSON to stdout')
    parser.add_argument('--version', action='version', version='Web Scraper 1.1.0')
    
    return parser

def generate_filename(url: str) -> str:
    """Generate a filename based on the URL."""
    parsed = urlparse(url)
    domain = parsed.netloc.replace('www.', '')
    return f"scraped_{domain.replace('.', '_').replace('-', '_')}"

async def main():
    """Main CLI entry point."""
    parser = create_parser()
    args = parser.parse_args()
    
    if args.verbose and not args.json_output:
        import logging
        logging.basicConfig(level=logging.DEBUG)

    if not args.filename:
        args.filename = generate_filename(args.url)

    os.makedirs(args.output_dir, exist_ok=True)

    if not args.json_output:
        print(f"Starting scrape of {args.url}")
        print(f"Max pages: {args.max_pages}, Delay: {args.delay}s, Concurrency: {args.concurrency}")
        print("-" * 50)

    scraper = WebScraper(
        base_url=args.url,
        max_pages=args.max_pages,
        delay=args.delay,
        concurrency=args.concurrency
    )

    try:
        scraped_data = await scraper.scrape()
        
        if args.json_output:
            print(json.dumps({"scraped_data": scraped_data}))
            return

        if not scraped_data:
            print("No content was scraped.")
            sys.exit(1)

        formatter = get_formatter(args.format, args.output_dir)
        output_file = formatter.format(scraped_data, args.filename)
        
        print("-" * 50)
        print(f"Scraping complete!")
        print(f"Pages scraped: {len(scraped_data)}")
        print(f"Output saved to: {output_file}")
        
    except KeyboardInterrupt:
        if not args.json_output:
            print("\nScraping interrupted.")
        sys.exit(1)
    except Exception as e:
        if not args.json_output:
            print(f"An error occurred: {e}", file=sys.stderr)
        else:
            print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

def run():
    """Runs the main async function."""
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("Exiting.")

if __name__ == "__main__":
    run()
