// Web Scraper Frontend JavaScript

class WebScraperUI {
    constructor() {
        this.form = document.getElementById('scraperForm');
        this.button = document.getElementById('scrapeButton');
        this.buttonText = this.button.querySelector('.button-text');
        this.spinner = this.button.querySelector('.spinner');
        this.resultsSection = document.getElementById('results');
        this.resultsContent = document.getElementById('resultsContent');
        this.errorSection = document.getElementById('error');
        this.errorContent = document.getElementById('errorContent');

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.form.addEventListener('submit', this.handleSubmit.bind(this));
        
        // Auto-format URL input
        const urlInput = document.getElementById('url');
        urlInput.addEventListener('blur', this.formatURL.bind(this));
        
        // Real-time validation feedback
        urlInput.addEventListener('input', this.validateURL.bind(this));
    }

    formatURL(event) {
        const url = event.target.value.trim();
        if (url && !url.startsWith('http://') && !url.startsWith('https://')) {
            event.target.value = 'https://' + url;
        }
    }

    validateURL(event) {
        const url = event.target.value.trim();
        const isValid = this.isValidURL(url);
        
        event.target.classList.toggle('invalid', !isValid && url.length > 0);
    }

    isValidURL(string) {
        try {
            new URL(string);
            return true;
        } catch (_) {
            return false;
        }
    }

    async handleSubmit(event) {
        event.preventDefault();
        
        // Hide previous results/errors
        this.hideResults();
        this.hideError();
        
        // Get form data
        const formData = new FormData(this.form);
        const data = Object.fromEntries(formData.entries());
        
        // Validate required fields
        if (!data.url || !this.isValidURL(data.url)) {
            this.showError('Please enter a valid URL starting with http:// or https://');
            return;
        }
        
        // Show loading state
        this.setLoadingState(true);
        
        try {
            // Call the Netlify function
            const response = await this.callScrapingAPI(data);
            
            if (response.success) {
                this.showResults(response);
            } else {
                this.showError(response.error || 'An error occurred while scraping the website.');
            }
        } catch (error) {
            console.error('Scraping error:', error);
            this.showError(`Failed to scrape website: ${error.message}`);
        } finally {
            this.setLoadingState(false);
        }
    }

    async callScrapingAPI(data) {
        // For now, we'll simulate the API call since we can't run Python directly in the browser
        // In a real deployment, this would call a Netlify function
        
        // Simulate processing time
        await this.sleep(2000);
        
        // Simulate different responses based on URL for demo purposes
        const url = data.url.toLowerCase();
        
        if (url.includes('example.com')) {
            return {
                success: true,
                pages_scraped: 3,
                format: data.format,
                filename: data.filename || this.generateFilename(data.url),
                download_url: '#', // Would be a real URL in production
                preview: this.generatePreviewData(data.format)
            };
        } else if (url.includes('error') || url.includes('fail')) {
            throw new Error('Website is unreachable or blocks scraping requests');
        } else {
            // Simulate a successful scrape for any other URL
            return {
                success: true,
                pages_scraped: Math.floor(Math.random() * 20) + 1,
                format: data.format,
                filename: data.filename || this.generateFilename(data.url),
                download_url: '#',
                preview: this.generatePreviewData(data.format)
            };
        }
    }

    generateFilename(url) {
        try {
            const domain = new URL(url).hostname.replace('www.', '');
            return `scraped_${domain.replace(/[.-]/g, '_')}`;
        } catch {
            return 'scraped_website';
        }
    }

    generatePreviewData(format) {
        const sampleData = {
            json: {
                metadata: {
                    scraped_at: new Date().toISOString(),
                    total_pages: 3,
                    scraper_version: "1.0.0"
                },
                pages: [
                    {
                        url: "https://example.com/",
                        title: "Example Domain",
                        text: "This domain is for use in illustrative examples..."
                    }
                ]
            },
            markdown: `# Website Scrape Results

**Scraped at:** ${new Date().toLocaleString()}  
**Total pages:** 3  

---

## Page 1: Example Domain

**URL:** https://example.com/

This domain is for use in illustrative examples in documents...

---`,
            pdf: "PDF content preview not available in browser. The PDF will contain formatted pages with titles, URLs, and extracted text content."
        };

        return sampleData[format] || sampleData.json;
    }

    showResults(response) {
        this.resultsContent.innerHTML = `
            <div class="result-summary">
                <h3>✅ Scraping Complete!</h3>
                <p><strong>Pages scraped:</strong> ${response.pages_scraped}</p>
                <p><strong>Format:</strong> ${response.format.toUpperCase()}</p>
                <p><strong>Filename:</strong> ${response.filename}.${response.format === 'markdown' ? 'md' : response.format}</p>
            </div>
            
            <div class="result-preview">
                <h4>Preview:</h4>
                <pre><code>${this.formatPreview(response.preview, response.format)}</code></pre>
            </div>
            
            <div class="result-actions">
                <a href="${response.download_url}" class="download-link" download>
                    📥 Download ${response.format.toUpperCase()} File
                </a>
                <p class="demo-note">
                    <em>Note: This is a demo. In production, clicking the download link would provide the actual scraped content.</em>
                </p>
            </div>
        `;
        
        this.resultsSection.classList.remove('hidden');
        this.resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    formatPreview(preview, format) {
        if (format === 'json') {
            return JSON.stringify(preview, null, 2);
        }
        return preview;
    }

    showError(message) {
        this.errorContent.innerHTML = `
            <p><strong>❌ Error:</strong> ${message}</p>
            <p>Please check the URL and try again. Make sure the website allows scraping and is accessible.</p>
        `;
        
        this.errorSection.classList.remove('hidden');
        this.errorSection.scrollIntoView({ behavior: 'smooth' });
    }

    hideResults() {
        this.resultsSection.classList.add('hidden');
    }

    hideError() {
        this.errorSection.classList.add('hidden');
    }

    setLoadingState(loading) {
        this.button.disabled = loading;
        
        if (loading) {
            this.buttonText.textContent = 'Scraping...';
            this.spinner.classList.remove('hidden');
        } else {
            this.buttonText.textContent = 'Start Scraping';
            this.spinner.classList.add('hidden');
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WebScraperUI();
});

// Add some demo functionality for the preview
document.addEventListener('DOMContentLoaded', () => {
    // Add click handler for demo URLs
    const urlInput = document.getElementById('url');
    
    // Add some example URLs for easy testing
    const examples = [
        'https://example.com',
        'https://httpbin.org',
        'https://jsonplaceholder.typicode.com'
    ];
    
    // You could add a dropdown or suggestions here
    console.log('Web Scraper UI initialized');
    console.log('Try these example URLs:', examples);
});