"""
Command Line Interface Module

Provides a CLI for the web scraper tool.
"""

import argparse
import sys
import os
from urllib.parse import urlparse
from .scraper import WebScraper
from .formatters import get_formatter


def validate_url(url: str) -> str:
    """
    Validate and normalize the provided URL.
    
    Args:
        url: The URL to validate
        
    Returns:
        Normalized URL
        
    Raises:
        argparse.ArgumentTypeError: If URL is invalid
    """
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
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  webscraper https://example.com --format json
  webscraper example.com --format markdown --max-pages 50
  webscraper https://blog.example.com --format pdf --output-dir ./results
        """
    )
    
    # Required arguments
    parser.add_argument(
        'url',
        type=validate_url,
        help='The website URL to scrape (e.g., https://example.com)'
    )
    
    # Optional arguments
    parser.add_argument(
        '--format', '-f',
        choices=['json', 'markdown', 'md', 'pdf'],
        default='json',
        help='Output format (default: json)'
    )
    
    parser.add_argument(
        '--output-dir', '-o',
        default='output',
        help='Output directory for results (default: output)'
    )
    
    parser.add_argument(
        '--max-pages', '-m',
        type=int,
        default=100,
        help='Maximum number of pages to scrape (default: 100)'
    )
    
    parser.add_argument(
        '--delay', '-d',
        type=float,
        default=1.0,
        help='Delay between requests in seconds (default: 1.0)'
    )
    
    parser.add_argument(
        '--filename', '-n',
        help='Output filename (without extension). If not provided, will be generated from URL'
    )
    
    parser.add_argument(
        '--verbose', '-v',
        action='store_true',
        help='Enable verbose logging'
    )
    
    parser.add_argument(
        '--version',
        action='version',
        version='Web Scraper 1.0.0'
    )
    
    return parser


def generate_filename(url: str) -> str:
    """
    Generate a filename based on the URL.
    
    Args:
        url: The website URL
        
    Returns:
        Generated filename
    """
    parsed = urlparse(url)
    domain = parsed.netloc.replace('www.', '')
    # Remove special characters and replace with underscores
    filename = domain.replace('.', '_').replace('-', '_')
    return f"scraped_{filename}"


def main():
    """Main CLI entry point."""
    parser = create_parser()
    args = parser.parse_args()
    
    try:
        # Configure logging level
        if args.verbose:
            import logging
            logging.basicConfig(level=logging.DEBUG)
        
        # Generate filename if not provided
        if not args.filename:
            args.filename = generate_filename(args.url)
        
        # Create output directory
        os.makedirs(args.output_dir, exist_ok=True)
        
        # Initialize scraper
        print(f"Starting scrape of {args.url}")
        print(f"Max pages: {args.max_pages}")
        print(f"Output format: {args.format}")
        print(f"Output directory: {args.output_dir}")
        print(f"Delay between requests: {args.delay}s")
        print("-" * 50)
        
        scraper = WebScraper(
            base_url=args.url,
            max_pages=args.max_pages,
            delay=args.delay
        )
        
        # Perform scraping
        scraped_data = scraper.scrape()
        
        if not scraped_data:
            print("No content was scraped. Please check the URL and try again.")
            sys.exit(1)
        
        # Format and save output
        formatter = get_formatter(args.format, args.output_dir)
        output_file = formatter.format(scraped_data, args.filename)
        
        print("-" * 50)
        print(f"Scraping complete!")
        print(f"Pages scraped: {len(scraped_data)}")
        print(f"Output saved to: {output_file}")
        
    except KeyboardInterrupt:
        print("\\nScraping interrupted by user.")
        sys.exit(1)
    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()