// Web Scraper Frontend JavaScript

class WebScraperUI {
    constructor() {
        this.form = document.getElementById("scraperForm");
        this.button = document.getElementById("scrapeButton");
        this.buttonText = this.button.querySelector(".button-text");
        this.spinner = this.button.querySelector(".spinner");
        this.resultsSection = document.getElementById("results");
        this.resultsContent = document.getElementById("resultsContent");
        this.errorSection = document.getElementById("error");
        this.errorContent = document.getElementById("errorContent");

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.form.addEventListener("submit", this.handleSubmit.bind(this));
        const urlInput = document.getElementById("url");
        urlInput.addEventListener("blur", this.formatURL.bind(this));
        urlInput.addEventListener("input", this.validateURL.bind(this));
    }

    formatURL(event) {
        const url = event.target.value.trim();
        if (url && !url.startsWith("http://") && !url.startsWith("https://")) {
            event.target.value = "https://" + url;
        }
    }

    validateURL(event) {
        event.target.classList.toggle("invalid", !this.isValidURL(event.target.value.trim()) && event.target.value.length > 0);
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
        this.hideResults();
        this.hideError();

        const formData = new FormData(this.form);
        const data = Object.fromEntries(formData.entries());

        if (!data.url || !this.isValidURL(data.url)) {
            this.showError("Please enter a valid URL starting with http:// or https://");
            return;
        }

        this.setLoadingState(true);

        try {
            const response = await this.callScrapingAPI(data);
            if (response.success) {
                this.showResults(response);
            } else {
                this.showError(response.error || "An error occurred while scraping the website.");
            }
        } catch (error) {
            console.error("Scraping error:", error);
            this.showError(`Failed to scrape website: ${error.message}`);
        } finally {
            this.setLoadingState(false);
        }
    }

    async callScrapingAPI(data) {
        const response = await fetch("/.netlify/functions/scrape", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                url: data.url,
                format: data.format,
                maxPages: parseInt(data.maxPages) || 100,
                delay: parseFloat(data.delay) || 1.0,
                filename: data.filename || null
            }),
        });

        if (!response.ok) {
            const errorBody = await response.json().catch(() => ({ error: `HTTP error! Status: ${response.status}` }));
            throw new Error(errorBody.message || errorBody.error);
        }

        return await response.json();
    }

    showResults(response) {
        const fileSizeFormatted = this.formatBytes(response.file_size);
        
        this.resultsContent.innerHTML = `
            <div class="result-summary">
                <h3>✅ Scraping Complete!</h3>
                <p><strong>Pages scraped:</strong> ${response.pages_scraped}</p>
                <p><strong>Format:</strong> ${response.format.toUpperCase()}</p>
                <p><strong>Filename:</strong> ${response.filename}</p>
                <p><strong>File size:</strong> ${fileSizeFormatted}</p>
            </div>
            <div class="result-preview">
                <h4>Preview (first few pages):</h4>
                <pre><code>${this.formatPreview(response.preview, response.format)}</code></pre>
                ${response.pages_scraped > 3 ? '<p class="preview-note"><em>💡 Download the full file to see all ' + response.pages_scraped + ' pages</em></p>' : ''}
            </div>
            <div class="result-actions">
                <a href="${response.download_url}" class="download-link" download="${response.filename}">
                    📥 Download Complete ${response.format.toUpperCase()} File (${response.pages_scraped} pages)
                </a>
            </div>
        `;
        this.resultsSection.classList.remove("hidden");
        this.resultsSection.scrollIntoView({ behavior: "smooth" });
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatPreview(preview, format) {
        if (format === "json") {
            try {
                return JSON.stringify(JSON.parse(preview), null, 2);
            } catch {
                return preview;
            }
        }
        return preview;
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
        this.errorSection.classList.remove("hidden");
        this.errorSection.scrollIntoView({ behavior: "smooth" });
    }

    hideResults() {
        this.resultsSection.classList.add("hidden");
    }

    hideError() {
        this.errorSection.classList.add("hidden");
    }

    setLoadingState(loading) {
        this.button.disabled = loading;
        this.buttonText.textContent = loading ? "Scraping..." : "Start Scraping";
        this.spinner.classList.toggle("hidden", !loading);
    }
}

document.addEventListener("DOMContentLoaded", () => new WebScraperUI());
