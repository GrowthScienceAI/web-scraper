"""
Web Scraper Package

A simple scraping tool that extracts all text from all pages of a user-provided website
and provides the user with JSON, MD, or PDF output.
"""

__version__ = "0.1.0"
__author__ = "Web Scraper Team"

from .scraper import WebScraper
from .formatters import JSONFormatter, MarkdownFormatter, PDFFormatter
from .cli import main

__all__ = ["WebScraper", "JSONFormatter", "MarkdownFormatter", "PDFFormatter", "main"]