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
            return { statusCode: 400, body: JSON.stringify({ success: false, error: 'URL is required' }) };
        }

        const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scraper-'));
        const filename = `scrape_${Date.now()}`;

        const pythonScriptPath = path.resolve(__dirname, '..', '..');
        const args = [
            '-m', 'webscraper.cli',
            url,
            '--format', format,
            '--max-pages', max_pages.toString(),
            '--delay', delay.toString(),
            '--concurrency', concurrency.toString(),
            '--output-dir', outputDir,
            '--filename', filename,
            '--silent'
        ];

        const pythonProcess = spawn('python3', args, { cwd: pythonScriptPath });

        let stdout = '';
        let stderr = '';
        pythonProcess.stdout.on('data', (data) => {
            stdout += data.toString();
        });
        pythonProcess.stderr.on('data', (data) => {
            stderr += data.toString();
        });

        const exitCode = await new Promise((resolve) => {
            pythonProcess.on('close', resolve);
        });

        if (exitCode !== 0) {
            console.error('Python script error:', stderr);
            const errorResult = JSON.parse(stdout);
            return { statusCode: 500, body: JSON.stringify({ success: false, error: errorResult.error || 'Scraping script failed.' }) };
        }

        const result = JSON.parse(stdout);
        const fileContent = fs.readFileSync(result.output_path);
        const fileExtension = path.extname(result.output_path).slice(1);
        const mimeType = {
            json: 'application/json',
            md: 'text/markdown',
            pdf: 'application/pdf',
        }[fileExtension] || 'application/octet-stream';

        const dataUrl = `data:${mimeType};base64,${fileContent.toString('base64')}`;
        
        let preview = fileContent.toString('utf-8');
        if (preview.length > 500) {
            preview = preview.substring(0, 500) + '...';
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                success: true,
                pages_scraped: result.pages_scraped,
                format: result.format,
                filename: result.filename,
                file_size: fileContent.length,
                download_url: dataUrl,
                preview: preview
            }),
        };
    } catch (e) {
        console.error('Error:', e);
        return { statusCode: 500, body: JSON.stringify({ success: false, error: e.toString() }) };
    }
};

exports.handler = allowCors(handler);
