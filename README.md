# 🌐 Web Scraper

A simple and effective web scraping tool that extracts text from all pages of a website and provides output in JSON, Markdown, or PDF format.

## Features

- **Full Website Crawling**: Automatically discovers and scrapes all pages within a domain
- **Multiple Output Formats**: Export your scraped content as JSON, Markdown, or PDF
- **Safe & Respectful**: Only scrapes pages from the same domain with configurable delays
- **Fast Processing**: Efficient text extraction with smart content filtering
- **Web Interface**: User-friendly web UI for easy scraping
- **Command Line Interface**: Powerful CLI for automation and scripting
- **Serverless Deployment**: Deployable to Netlify with serverless functions

## Installation

### From Source

```bash
git clone https://github.com/your-org/web-scraper.git
cd web-scraper
pip install -r requirements.txt
pip install -e .
```

### Using pip (when published)

```bash
pip install web-scraper
```

## Requirements

- Python 3.8 or higher
- Node.js 18+ (for Netlify deployment)
- Dependencies:
  - requests >= 2.31.0
  - beautifulsoup4 >= 4.12.0
  - reportlab >= 4.0.0
  - lxml >= 4.9.0

## Usage

### Command Line Interface

Basic usage:

```bash
webscraper https://example.com
```

With options:

```bash
# Scrape and save as JSON (default)
webscraper https://example.com --format json

# Scrape and save as Markdown
webscraper https://example.com --format markdown --max-pages 50

# Scrape and save as PDF with custom filename
webscraper https://example.com --format pdf --filename my-scrape --output-dir ./results

# Scrape with custom delay and max pages
webscraper https://blog.example.com --delay 2.0 --max-pages 100
```

### CLI Options

- `url` - The website URL to scrape (required)
- `--format, -f` - Output format: json, markdown, md, or pdf (default: json)
- `--output-dir, -o` - Output directory for results (default: output)
- `--max-pages, -m` - Maximum number of pages to scrape (default: 100)
- `--delay, -d` - Delay between requests in seconds (default: 1.0)
- `--filename, -n` - Custom output filename without extension (auto-generated if not provided)
- `--verbose, -v` - Enable verbose logging
- `--version` - Show version number

### Python API

```python
from webscraper import WebScraper
from webscraper.formatters import get_formatter

# Initialize scraper
scraper = WebScraper(
    base_url="https://example.com",
    max_pages=100,
    delay=1.0
)

# Perform scraping
data = scraper.scrape()
print(f"Scraped {len(data)} pages")

# Format and save output
formatter = get_formatter('json', output_dir='./output')
output_file = formatter.format(data, 'scraped_example_com')
print(f"Saved to: {output_file}")
```

### Web Interface

1. Deploy to Netlify (see Deployment section)
2. Visit your deployed site
3. Enter a URL, select format, and configure options
4. Click "Start Scraping"
5. Download the results when complete

## Output Formats

### JSON

Structured JSON with metadata and page content:

```json
{
  "metadata": {
    "scraped_at": "2024-11-09T12:00:00",
    "total_pages": 25,
    "scraper_version": "1.0.0"
  },
  "pages": [
    {
      "url": "https://example.com/page1",
      "title": "Page Title",
      "text": "Extracted text content..."
    }
  ]
}
```

### Markdown

Human-readable Markdown document:

```markdown
# Website Scrape Results

**Scraped at:** 2024-11-09 12:00:00
**Total pages:** 25

---

## Page 1: Page Title

**URL:** https://example.com/page1

Extracted text content...
```

### PDF

Professional PDF document with formatted pages, titles, and URLs.

## How It Works

1. **URL Normalization**: Validates and normalizes the starting URL
2. **Breadth-First Crawling**: Uses BFS algorithm to discover all pages
3. **Same-Domain Filtering**: Only follows links within the same domain
4. **Content Extraction**: Uses BeautifulSoup to extract text, removing scripts and styles
5. **Smart Filtering**: Skips non-HTML files (PDFs, images, etc.)
6. **Rate Limiting**: Respects configurable delays between requests
7. **Formatting**: Converts scraped data to requested output format

## Deployment

### Netlify Deployment

1. Fork or clone this repository
2. Connect to Netlify:
   - Go to [Netlify](https://netlify.com)
   - Click "Add new site" → "Import an existing project"
   - Connect to your Git repository
   - Netlify will auto-detect the configuration from `netlify.toml`
3. Deploy!

The deployment will:
- Install Python dependencies
- Build the web interface
- Deploy serverless functions
- Make the scraper available at your Netlify URL

### Environment Variables

No environment variables are required for basic operation. Optional:

- `PYTHON_VERSION` - Python version (default: 3.11)
- `NODE_VERSION` - Node.js version (default: 18)

## Architecture

```
┌─────────────────┐
│  Web Interface  │ (HTML/CSS/JS)
│  (Frontend)     │
└────────┬────────┘
         │ HTTP POST
         ↓
┌─────────────────┐
│ Netlify Function│ (Node.js)
│  (scrape.js)    │
└────────┬────────┘
         │ spawns
         ↓
┌─────────────────┐
│ Python CLI      │ (webscraper)
│  WebScraper     │
└────────┬────────┘
         │
         ↓
┌─────────────────┐
│ Output File     │ (JSON/MD/PDF)
│ (formatted)     │
└─────────────────┘
```

## Project Structure

```
web-scraper/
├── src/webscraper/          # Python package
│   ├── __init__.py          # Package initialization
│   ├── scraper.py           # Core scraping logic
│   ├── cli.py               # Command-line interface
│   └── formatters.py        # Output formatters
├── netlify/functions/       # Serverless functions
│   └── scrape.js            # Netlify function handler
├── public/                  # Frontend assets
│   ├── index.html           # Web interface
│   ├── script.js            # Frontend JavaScript
│   └── styles.css           # Styling
├── pyproject.toml           # Python project config
├── setup.py                 # Package setup
├── requirements.txt         # Python dependencies
├── netlify.toml             # Netlify configuration
└── README.md                # This file
```

## Best Practices

### Responsible Scraping

- **Respect robots.txt**: Check if scraping is allowed
- **Use appropriate delays**: Don't overwhelm servers (default: 1 second)
- **Limit page count**: Use `--max-pages` to avoid excessive scraping
- **Check Terms of Service**: Ensure you're allowed to scrape the website
- **Don't scrape personal data**: Respect privacy and data protection laws

### Performance Tips

- Start with a small `--max-pages` value to test
- Increase `--delay` if you're getting blocked
- Use JSON format for fastest processing
- For large sites, consider running overnight

## Troubleshooting

### "No content was scraped"

- Check if the URL is accessible
- Some websites block automated requests
- Try increasing the delay: `--delay 2.0`
- Check if the website requires JavaScript (this scraper doesn't execute JS)

### "403 Forbidden" or "429 Too Many Requests"

- The website is blocking your requests
- Increase delay between requests
- Some sites have strict anti-scraping measures

### "Command not found: webscraper"

- Make sure you've installed the package: `pip install -e .`
- Check if the installation directory is in your PATH
- Try using: `python -m webscraper.cli` instead

### PDF Generation Issues

- Some Unicode characters may cause issues
- Try using JSON or Markdown format instead
- Report the issue with the specific URL

## Development

### Running Tests

```bash
pip install -e ".[test]"
pytest
```

### Code Formatting

```bash
pip install -e ".[dev]"
black src/
```

### Type Checking

```bash
mypy src/
```

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This tool is for educational and research purposes. Always respect website terms of service, robots.txt files, and applicable laws when scraping websites. The authors are not responsible for misuse of this tool.

## Support

- Report bugs: [GitHub Issues](https://github.com/your-org/web-scraper/issues)
- Documentation: [GitHub README](https://github.com/your-org/web-scraper#readme)

## Changelog

### v1.0.0 (2024-11-09)

- Initial release
- Full website crawling with BFS algorithm
- Multiple output formats (JSON, Markdown, PDF)
- Web interface with Netlify deployment
- Command-line interface
- Configurable delays and page limits
- Same-domain filtering
- Smart content extraction

---

Made with ❤️ by the Web Scraper Team
