const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Helper to handle CORS
const allowCors = (fn) => async (event) => {
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    };

    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 204, headers };
    }

    const response = await fn(event);
    response.headers = { ...response.headers, ...headers };
    return response;
};

const handler = async (event) => {
    try {
        const { url, format = 'json', max_pages = 100, delay = 1.0, concurrency = 10 } = JSON.parse(event.body);

        if (!url) {
            return { statusCode: 400, body: 'URL is required' };
        }

        const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scraper-'));
        const filename = `scrape_${Date.now()}`;
        const outputPath = path.join(outputDir, `${filename}.${format}`);

        const pythonScriptPath = path.resolve(__dirname, '..', '..');
        const args = [
            '-m', 'webscraper.cli',
            url,
            '--format', format,
            '--max-pages', max_pages.toString(),
            '--delay', delay.toString(),
            '--concurrency', concurrency.toString(),
            '--output-dir', outputDir,
            '--filename', filename
        ];

        const pythonProcess = spawn('python3', args, { cwd: pythonScriptPath });

        let error = '';
        pythonProcess.stderr.on('data', (data) => {
            error += data.toString();
        });

        await new Promise((resolve, reject) => {
            pythonProcess.on('close', (code) => {
                if (code !== 0) {
                    reject(new Error(`Python script exited with code ${code}: ${error}`));
                } else {
                    resolve();
                }
            });
        });

        const fileContent = fs.readFileSync(outputPath);
        const fileExtension = path.extname(outputPath).slice(1);
        const mimeType = {
            json: 'application/json',
            md: 'text/markdown',
            pdf: 'application/pdf',
        }[fileExtension] || 'application/octet-stream';

        const dataUrl = `data:${mimeType};base64,${fileContent.toString('base64')}`;
        
        // Generate a small preview of the content
        let preview = fileContent.toString('utf-8');
        if (preview.length > 500) {
            preview = preview.substring(0, 500) + '...';
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'Scraping complete',
                downloadUrl: dataUrl,
                preview: preview,
                filename: `${filename}.${format}`
            }),
        };
    } catch (e) {
        console.error('Error:', e);
        return { statusCode: 500, body: e.toString() };
    }
};

exports.handler = allowCors(handler);
