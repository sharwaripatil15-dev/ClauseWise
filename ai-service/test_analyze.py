import requests

PDF_PATH = "C:\\Users\\ADMIN\\Downloads\\test.pdf"  # <-- change this to your real PDF path

with open(PDF_PATH, "rb") as f:
    files = {"file": (PDF_PATH.split("\\")[-1], f, "application/pdf")}
    data = {"fileType": "pdf", "fileName": PDF_PATH.split("\\")[-1], "documentId": "test123"}
    response = requests.post("http://localhost:8000/analyze", files=files, data=data)

print("Status:", response.status_code)
print(response.json())