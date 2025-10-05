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
    const { url, format = "json", maxPages = 100, delay = 1.0, filename } = JSON.parse(event.body || "{}");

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

    const args = [
      url,
      "--format", format,
      "--max-pages", maxPages.toString(),
      "--delay", delay.toString(),
      "--output-dir", outputDir,
      "--filename", generatedFilename,
    ];

    const scraperProcess = spawn("webscraper", args);

    let stdout = "";
    let stderr = "";

    scraperProcess.stdout.on("data", (data) => (stdout += data.toString()));
    scraperProcess.stderr.on("data", (data) => (stderr += data.toString()));

    scraperProcess.on("close", async (code) => {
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

        const response = {
          success: true,
          pages_scraped: extractPagesScraped(stdout),
          format: format,
          filename: outputFilename,
          download_url: `data:${mimeType};base64,${fileContent.toString("base64")}`,
          preview: fileContent.toString("utf-8").substring(0, 1000) + "...",
          file_size: fileContent.length,
        };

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
  const match = stdout.match(/Pages scraped: (\d+)/);
  return match ? parseInt(match[1], 10) : 0;
}
