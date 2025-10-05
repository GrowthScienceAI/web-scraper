// Web Scraper Frontend JavaScript - Production Version with Real API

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
            // Call the real Netlify function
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
        const apiUrl = '/.netlify/functions/scrape';
        
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                url: data.url,
                format: data.format,
                maxPages: parseInt(data.maxPages) || 100,
                delay: parseFloat(data.delay) || 1.0,
                filename: data.filename || null
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    showResults(response) {
        // Create download link based on data URL
        const downloadContent = this.createDownloadContent(response);
        
        this.resultsContent.innerHTML = `
            <div class="result-summary">
                <h3>✅ Scraping Complete!</h3>
                <p><strong>Pages scraped:</strong> ${response.pages_scraped}</p>
                <p><strong>Format:</strong> ${response.format.toUpperCase()}</p>
                <p><strong>Filename:</strong> ${response.filename}</p>
                <p><strong>File size:</strong> ${this.formatBytes(response.file_size)}</p>
            </div>
            
            <div class="result-preview">
                <h4>Preview:</h4>
                <pre><code>${this.formatPreview(response.preview, response.format)}</code></pre>
            </div>
            
            <div class="result-actions">
                ${downloadContent}
            </div>
        `;
        
        this.resultsSection.classList.remove('hidden');
        this.resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    createDownloadContent(response) {
        if (response.download_url && response.download_url.startsWith('data:')) {
            // Handle data URL downloads
            return `
                <a href="${response.download_url}" 
                   class="download-link" 
                   download="${response.filename}">
                    📥 Download ${response.format.toUpperCase()} File
                </a>
            `;
        } else if (response.download_url) {
            // Handle regular URL downloads
            return `
                <a href="${response.download_url}" 
                   class="download-link" 
                   target="_blank"
                   rel="noopener noreferrer">
                    📥 Download ${response.format.toUpperCase()} File
                </a>
            `;
        } else {
            return `
                <p class="download-error">
                    ❌ Download not available. Please try again or contact support.
                </p>
            `;
        }
    }

    formatPreview(preview, format) {
        if (format === 'json' && typeof preview === 'object') {
            return JSON.stringify(preview, null, 2);
        }
        return preview || 'No preview available';
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showError(message) {
        this.errorContent.innerHTML = `
            <p><strong>❌ Error:</strong> ${message}</p>
            <p>Please check the URL and try again. Make sure the website allows scraping and is accessible.</p>
            <details class="error-details">
                <summary>Troubleshooting Tips</summary>
                <ul>
                    <li>Ensure the URL is correct and accessible</li>
                    <li>Some websites block automated requests</li>
                    <li>Try a different URL or increase the delay between requests</li>
                    <li>Check if the website has a robots.txt file that restricts scraping</li>
                </ul>
            </details>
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
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WebScraperUI();
    
    // Add development helpers
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        console.log('🚀 Web Scraper UI initialized in development mode');
        console.log('💡 Try these example URLs for testing:');
        console.log('   • https://example.com');
        console.log('   • https://httpbin.org');
        console.log('   • https://jsonplaceholder.typicode.com');
    }
});