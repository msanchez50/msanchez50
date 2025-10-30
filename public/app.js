const API_BASE_URL = window.API_BASE_URL || window.location.origin;

function setStatus(message, type = 'info') {
  const statusElement = document.getElementById('status');
  statusElement.textContent = message;
  statusElement.dataset.type = type;
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = btoa(
        new Uint8Array(reader.result)
          .reduce((data, byte) => data + String.fromCharCode(byte), '')
      );
      resolve({
        name: file.name,
        content: base64,
        type: file.type,
        size: file.size
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

function extractFileName(contentDisposition, fallback) {
  if (!contentDisposition) {
    return fallback;
  }
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match ? match[1] : fallback;
}

async function submitForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  setStatus('Generating templates...');

  try {
    const outputName = form.outputName.value.trim();
    const files = Array.from(form.inputFiles.files || []);
    const payload = {
      outputName,
      files: await Promise.all(files.map(readFileAsBase64))
    };

    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown server error' }));
      throw new Error(error.message || 'Failed to generate templates');
    }

    const blob = await response.blob();
    const fileName = extractFileName(response.headers.get('Content-Disposition'), `${outputName}.tar.gz`);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setStatus(`Templates generated successfully. Download should start automatically (${fileName}).`, 'success');
  } catch (error) {
    console.error(error);
    setStatus(error.message || 'An unexpected error occurred.', 'error');
  } finally {
    submitButton.disabled = false;
  }
}

document.getElementById('generator-form').addEventListener('submit', submitForm);
setStatus('Select files to include and click Generate Templates.');
