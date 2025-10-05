"""
Output Formatters Module

Handles formatting scraped content into different output formats (JSON, Markdown, PDF).
"""

import json
import os
from typing import List, Dict
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch


class BaseFormatter:
    """Base class for all output formatters."""
    
    def __init__(self, output_dir: str = "output"):
        """
        Initialize the formatter.
        
        Args:
            output_dir: Directory to save output files
        """
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)
    
    def format(self, data: List[Dict[str, str]], filename: str) -> str:
        """
        Format the scraped data and save to file.
        
        Args:
            data: List of scraped content dictionaries
            filename: Base filename (without extension)
            
        Returns:
            Path to the saved file
        """
        raise NotImplementedError("Subclasses must implement format method")


class JSONFormatter(BaseFormatter):
    """Formatter for JSON output."""
    
    def format(self, data: List[Dict[str, str]], filename: str) -> str:
        """
        Format data as JSON.
        
        Args:
            data: List of scraped content dictionaries
            filename: Base filename (without extension)
            
        Returns:
            Path to the saved JSON file
        """
        output_file = os.path.join(self.output_dir, f"{filename}.json")
        
        # Add metadata
        output_data = {
            "metadata": {
                "scraped_at": datetime.now().isoformat(),
                "total_pages": len(data),
                "scraper_version": "1.0.0"
            },
            "pages": data
        }
        
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(output_data, f, indent=2, ensure_ascii=False)
        
        return output_file


class MarkdownFormatter(BaseFormatter):
    """Formatter for Markdown output."""
    
    def format(self, data: List[Dict[str, str]], filename: str) -> str:
        """
        Format data as Markdown.
        
        Args:
            data: List of scraped content dictionaries
            filename: Base filename (without extension)
            
        Returns:
            Path to the saved Markdown file
        """
        output_file = os.path.join(self.output_dir, f"{filename}.md")
        
        with open(output_file, 'w', encoding='utf-8') as f:
            # Write header
            f.write(f"# Website Scrape Results\n\n")
            f.write(f"**Scraped at:** {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}  \n")
            f.write(f"**Total pages:** {len(data)}  \n\n")
            f.write("---\n\n")
            
            # Write content for each page
            for i, page in enumerate(data, 1):
                f.write(f"## Page {i}: {page['title']}\n\n")
                f.write(f"**URL:** {page['url']}\n\n")
                f.write(f"{page['text']}\n\n")
                f.write("---\n\n")
        
        return output_file


class PDFFormatter(BaseFormatter):
    """Formatter for PDF output."""
    
    def format(self, data: List[Dict[str, str]], filename: str) -> str:
        """
        Format data as PDF.
        
        Args:
            data: List of scraped content dictionaries
            filename: Base filename (without extension)
            
        Returns:
            Path to the saved PDF file
        """
        output_file = os.path.join(self.output_dir, f"{filename}.pdf")
        
        # Create PDF document
        doc = SimpleDocTemplate(output_file, pagesize=letter)
        styles = getSampleStyleSheet()
        
        # Create custom styles
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=18,
            spaceAfter=30,
        )
        
        page_title_style = ParagraphStyle(
            'CustomPageTitle',
            parent=styles['Heading2'],
            fontSize=14,
            spaceAfter=12,
        )
        
        url_style = ParagraphStyle(
            'URLStyle',
            parent=styles['Normal'],
            fontSize=10,
            textColor='blue',
            spaceAfter=12,
        )
        
        content_style = ParagraphStyle(
            'ContentStyle',
            parent=styles['Normal'],
            fontSize=10,
            spaceAfter=20,
        )
        
        # Build PDF content
        story = []
        
        # Title page
        story.append(Paragraph("Website Scrape Results", title_style))
        story.append(Paragraph(f"Scraped at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", styles['Normal']))
        story.append(Paragraph(f"Total pages: {len(data)}", styles['Normal']))
        story.append(Spacer(1, 0.5*inch))
        
        # Content pages
        for i, page in enumerate(data, 1):
            # Page title
            story.append(Paragraph(f"Page {i}: {page['title']}", page_title_style))
            
            # URL
            story.append(Paragraph(f"URL: {page['url']}", url_style))
            
            # Content (truncate if too long for PDF)
            content = page['text']
            if len(content) > 3000:  # Limit content length for PDF
                content = content[:3000] + "... (content truncated)"
            
            story.append(Paragraph(content, content_style))
            story.append(Spacer(1, 0.2*inch))
        
        # Build PDF
        doc.build(story)
        
        return output_file


def get_formatter(format_type: str, output_dir: str = "output") -> BaseFormatter:
    """
    Get the appropriate formatter for the given format type.
    
    Args:
        format_type: The desired output format ('json', 'markdown', or 'pdf')
        output_dir: Directory to save output files
        
    Returns:
        Formatter instance
        
    Raises:
        ValueError: If format_type is not supported
    """
    formatters = {
        'json': JSONFormatter,
        'markdown': MarkdownFormatter,
        'md': MarkdownFormatter,  # Allow 'md' as alias
        'pdf': PDFFormatter,
    }
    
    if format_type.lower() not in formatters:
        raise ValueError(f"Unsupported format: {format_type}. Supported formats: {list(formatters.keys())}")
    
    return formatters[format_type.lower()](output_dir)