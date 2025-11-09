// Netlify Function for Web Scraping
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs").promises;
const crypto = require("crypto");

// CORS headers
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

exports.handler = async (event) => {
  // Handle CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: "",
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const requestBody = JSON.parse(event.body || "{}");
    console.log("Received request body:", requestBody);
    
    const { url, format = "json", maxPages = 100, delay = 1.0, filename } = requestBody;
    
    console.log("Parsed parameters:", { url, format, maxPages, delay, filename });

    if (!url) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: "URL is required" }),
      };
    }

    const result = await runScraper(url, format, maxPages, delay, filename);

    return {
      statusCode: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(result),
    };
  } catch (error) {
    console.error("Scraping error:", error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ error: "Internal server error", message: error.message }),
    };
  }
};

function runScraper(url, format, maxPages, delay, filename) {
  return new Promise((resolve, reject) => {
    const sessionId = crypto.randomBytes(16).toString("hex");
    const outputDir = `/tmp/scraper_${sessionId}`;
    const generatedFilename = filename || generateFilename(url);

    // Use Python module execution instead of binary command
    // This ensures the module runs even if the webscraper binary isn't in PATH
    const pythonArgs = [
      "-m", "webscraper.cli",
      url,
      "--format", format,
      "--max-pages", maxPages.toString(),
      "--delay", delay.toString(),
      "--output-dir", outputDir,
      "--filename", generatedFilename,
    ];

    console.log("Executing Python webscraper with args:", pythonArgs);

    const scraperProcess = spawn("python3", pythonArgs);

    let stdout = "";
    let stderr = "";

    scraperProcess.stdout.on("data", (data) => (stdout += data.toString()));
    scraperProcess.stderr.on("data", (data) => (stderr += data.toString()));

    scraperProcess.on("close", async (code) => {
      console.log("Scraper process finished with code:", code);
      console.log("Scraper stdout:", stdout);
      console.log("Scraper stderr:", stderr);
      
      if (code !== 0) {
        console.error(`Scraper process exited with code ${code}:`, stderr);
        return reject(new Error(`Scraping failed: ${stderr || "Unknown error"}`.trim()));
      }

      try {
        const fileExtension = format === "markdown" ? "md" : format;
        const outputFilename = `${generatedFilename}.${fileExtension}`;
        const filePath = path.join(outputDir, outputFilename);

        const fileContent = await fs.readFile(filePath);
        const mimeType = getMimeType(format);

        const fileContentText = fileContent.toString("utf-8");
        const pagesScraped = extractPagesScraped(stdout);
        console.log(`Extracted pages count: ${pagesScraped} from stdout patterns`);
        
        const response = {
          success: true,
          pages_scraped: pagesScraped,
          format: format,
          filename: outputFilename,
          download_url: `data:${mimeType};base64,${fileContent.toString("base64")}`,
          preview: generatePreview(fileContentText, format),
          file_size: fileContent.length,
        };
        
        console.log("Final response:", { ...response, download_url: "[DATA_URL]", preview: "[PREVIEW]" });

        await fs.rm(outputDir, { recursive: true, force: true });
        resolve(response);
      } catch (fileError) {
        reject(new Error(`Failed to read or process output file: ${fileError.message}`));
      }
    });

    scraperProcess.on("error", (err) => {
      reject(new Error(`Failed to start scraper process: ${err.message}`));
    });
  });
}

function generateFilename(url) {
  try {
    const domain = new URL(url).hostname.replace("www.", "");
    return `scraped_${domain.replace(/[.-]/g, "_")}`;
  } catch {
    return "scraped_website";
  }
}

function getMimeType(format) {
  switch (format) {
    case "json": return "application/json";
    case "markdown":
    case "md": return "text/markdown";
    case "pdf": return "application/pdf";
    default: return "application/octet-stream";
  }
}

function extractPagesScraped(stdout) {
  // Try multiple patterns to extract page count
  const patterns = [
    /Pages scraped: (\d+)/i,
    /Scraping complete\. Found (\d+) pages/i,
    /total pages: (\d+)/i,
    /(\d+) pages/i
  ];
  
  for (const pattern of patterns) {
    const match = stdout.match(pattern);
    if (match) {
      return parseInt(match[1], 10);
    }
  }
  return 0;
}

function generatePreview(content, format) {
  if (format === 'json') {
    try {
      const parsed = JSON.parse(content);
      // Show metadata and first few pages
      const preview = {
        metadata: parsed.metadata,
        pages: parsed.pages ? parsed.pages.slice(0, 2) : [],
        note: parsed.pages && parsed.pages.length > 2 ? `... and ${parsed.pages.length - 2} more pages` : null
      };
      return JSON.stringify(preview, null, 2);
    } catch {
      return content.substring(0, 1000) + (content.length > 1000 ? '...' : '');
    }
  } else if (format === 'markdown' || format === 'md') {
    // For markdown, show header and first couple sections
    const lines = content.split('\n');
    const previewLines = [];
    let sectionCount = 0;
    
    for (const line of lines) {
      previewLines.push(line);
      if (line.startsWith('## Page ')) {
        sectionCount++;
        if (sectionCount >= 3) { // Show first 2-3 pages
          previewLines.push('\n*... additional pages available in full download ...*');
          break;
        }
      }
      if (previewLines.length > 50) { // Limit lines
        previewLines.push('\n*... preview truncated ...*');
        break;
      }
    }
    return previewLines.join('\n');
  } else {
    // For other formats, show beginning
    return content.substring(0, 1500) + (content.length > 1500 ? '\n\n... content continues in download ...' : '');
  }
}
