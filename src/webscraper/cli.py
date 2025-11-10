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

def eprint(*args, **kwargs):
    """Prints to stderr."""
    print(*args, file=sys.stderr, **kwargs)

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
    parser.add_argument('--silent', '-s', action='store_true', help='Suppress informational output')
    parser.add_argument('--version', action='version', version='Web Scraper 1.2.0')
    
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
    
    if args.verbose and not args.silent:
        import logging
        logging.basicConfig(level=logging.DEBUG)

    if not args.filename:
        args.filename = generate_filename(args.url)

    os.makedirs(args.output_dir, exist_ok=True)

    if not args.silent:
        eprint(f"Starting scrape of {args.url}")
        eprint(f"Max pages: {args.max_pages}, Delay: {args.delay}s, Concurrency: {args.concurrency}")
        eprint("-" * 50)

    scraper = WebScraper(
        base_url=args.url,
        max_pages=args.max_pages,
        delay=args.delay,
        concurrency=args.concurrency
    )

    try:
        scraped_data = await scraper.scrape()
        
        if not scraped_data:
            if not args.silent:
                eprint("No content was scraped.")
            sys.exit(1)

        formatter = get_formatter(args.format, args.output_dir)
        output_file = formatter.format(scraped_data, args.filename)
        
        summary = {
            "success": True,
            "pages_scraped": len(scraped_data),
            "output_path": output_file,
            "format": args.format,
            "filename": os.path.basename(output_file)
        }
        print(json.dumps(summary))

        if not args.silent:
            eprint("-" * 50)
            eprint(f"Scraping complete!")
            eprint(f"Pages scraped: {summary['pages_scraped']}")
            eprint(f"Output saved to: {summary['output_path']}")
        
    except KeyboardInterrupt:
        if not args.silent:
            eprint("\nScraping interrupted.")
        sys.exit(1)
    except Exception as e:
        if not args.silent:
            eprint(f"An error occurred: {e}")
        else:
            print(json.dumps({"success": False, "error": str(e)}), file=sys.stdout)
        sys.exit(1)

def run():
    """Runs the main async function."""
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        if not any(arg in sys.argv for arg in ['--silent', '-s']):
            eprint("Exiting.")

if __name__ == "__main__":
    run()
