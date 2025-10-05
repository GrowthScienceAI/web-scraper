// Netlify Function for Web Scraping
// This is a Node.js serverless function that handles scraping requests

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto');

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

exports.handler = async (event, context) => {
  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: '',
    };
  }

  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const { url, format = 'json', maxPages = 100, delay = 1.0, filename } = JSON.parse(event.body || '{}');

    // Validate required parameters
    if (!url) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'URL is required' }),
      };
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Invalid URL format' }),
      };
    }

    // Validate format
    const allowedFormats = ['json', 'markdown', 'md', 'pdf'];
    if (!allowedFormats.includes(format.toLowerCase())) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: `Invalid format. Allowed formats: ${allowedFormats.join(', ')}` 
        }),
      };
    }

    // Generate a unique session ID
    const sessionId = crypto.randomBytes(16).toString('hex');
    const outputDir = `/tmp/scraper_${sessionId}`;

    // Create output directory
    await fs.mkdir(outputDir, { recursive: true });

    // For Netlify deployment, we'd need to have Python and the webscraper package available
    // This is a simplified example - in production, you'd need to:
    // 1. Include Python runtime
    // 2. Install the webscraper package
    // 3. Handle file storage (S3, etc.)

    // Simulate the scraping process for now
    const result = await simulateScraping({
      url,
      format: format.toLowerCase(),
      maxPages: Math.min(parseInt(maxPages) || 100, 1000), // Cap at 1000 pages
      delay: Math.max(parseFloat(delay) || 1.0, 0.5), // Minimum 0.5 second delay
      filename: filename || generateFilename(url),
      outputDir,
      sessionId
    });

    return {
      statusCode: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(result),
    };

  } catch (error) {
    console.error('Scraping error:', error);
    
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred while processing your request'
      }),
    };
  }
};

// Simulate scraping for demo purposes
async function simulateScraping({ url, format, maxPages, delay, filename, outputDir, sessionId }) {
  // In a real implementation, this would call the Python webscraper
  // For now, we'll simulate the process
  
  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));
  
  // Generate sample data
  const pagesScraped = Math.floor(Math.random() * Math.min(maxPages, 20)) + 1;
  const domain = new URL(url).hostname;
  
  const sampleData = {
    metadata: {
      scraped_at: new Date().toISOString(),
      total_pages: pagesScraped,
      scraper_version: "1.0.0",
      source_url: url,
      format: format
    },
    pages: Array.from({ length: pagesScraped }, (_, i) => ({
      url: `${url}${i > 0 ? `/page${i + 1}` : ''}`,
      title: `${domain.replace('www.', '')} - Page ${i + 1}`,
      text: `This is sample text content from page ${i + 1} of ${domain}. In a real scraping scenario, this would contain the actual extracted text from the webpage.`
    }))
  };

  // Format the output based on requested format
  let content;
  let fileExtension;
  let mimeType;

  switch (format) {
    case 'json':
      content = JSON.stringify(sampleData, null, 2);
      fileExtension = 'json';
      mimeType = 'application/json';
      break;
      
    case 'markdown':
    case 'md':
      content = formatAsMarkdown(sampleData);
      fileExtension = 'md';
      mimeType = 'text/markdown';
      break;
      
    case 'pdf':
      // For PDF, we'd need to use a PDF library
      // For now, return a placeholder
      content = 'PDF generation would happen here in a real implementation';
      fileExtension = 'pdf';
      mimeType = 'application/pdf';
      break;
      
    default:
      throw new Error(`Unsupported format: ${format}`);
  }

  // In a real implementation, you'd save the file and return a download URL
  // For demo purposes, we'll return the content directly (small files only)
  
  const finalFilename = `${filename}.${fileExtension}`;
  
  return {
    success: true,
    pages_scraped: pagesScraped,
    format: format,
    filename: finalFilename,
    // In production, this would be a signed URL to download the file
    download_url: `data:${mimeType};base64,${Buffer.from(content).toString('base64')}`,
    preview: format === 'json' ? sampleData : content.substring(0, 1000) + (content.length > 1000 ? '...' : ''),
    file_size: Buffer.from(content).length,
    session_id: sessionId
  };
}

function formatAsMarkdown(data) {
  let markdown = `# Website Scrape Results\n\n`;
  markdown += `**Scraped at:** ${new Date(data.metadata.scraped_at).toLocaleString()}  \n`;
  markdown += `**Total pages:** ${data.metadata.total_pages}  \n`;
  markdown += `**Source URL:** ${data.metadata.source_url}  \n\n`;
  markdown += `---\n\n`;

  data.pages.forEach((page, i) => {
    markdown += `## Page ${i + 1}: ${page.title}\n\n`;
    markdown += `**URL:** ${page.url}\n\n`;
    markdown += `${page.text}\n\n`;
    markdown += `---\n\n`;
  });

  return markdown;
}

function generateFilename(url) {
  try {
    const domain = new URL(url).hostname.replace('www.', '');
    const timestamp = new Date().toISOString().slice(0, 10);
    return `scraped_${domain.replace(/[.-]/g, '_')}_${timestamp}`;
  } catch {
    return `scraped_website_${new Date().toISOString().slice(0, 10)}`;
  }
}