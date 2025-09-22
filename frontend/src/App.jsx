import { useState } from "react";
import { CloudUpload, ShieldCheck, XCircle, QrCode } from "lucide-react";

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      setPreview(URL.createObjectURL(uploadedFile));
      setResult(null);
      setError(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      setPreview(URL.createObjectURL(droppedFile));
      setResult(null);
      setError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please upload a certificate image.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("http://127.0.0.1:8000/extract/", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Failed to extract data");

      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex flex-col items-center p-6">
      {/* Header */}
      <header className="text-center mb-10">
        <h1 className="text-4xl font-extrabold text-gray-800 tracking-tight">
          Certificate Authenticity <span className="text-indigo-600">Verifier</span>
        </h1>
        <p className="mt-3 text-gray-600 max-w-xl mx-auto">
          Upload your certificate to check its authenticity using OCR +
          Database Validation.
        </p>
      </header>

      {/* Upload Box */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="w-full max-w-2xl bg-white border-2 border-dashed border-indigo-300 rounded-2xl shadow-lg flex flex-col items-center justify-center p-10 hover:shadow-xl transition"
      >
        <CloudUpload className="w-16 h-16 text-indigo-500 mb-4" />
        <p className="text-lg font-medium text-gray-700">
          Drag, Upload or Paste your Certificate
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Supported: JPG, PNG, PDF (up to 10MB)
        </p>

        <label className="mt-6">
          <span className="px-6 py-2 bg-indigo-600 text-white rounded-lg shadow cursor-pointer hover:bg-indigo-700 transition">
            Browse File
          </span>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {file && (
          <div className="mt-4 text-sm text-gray-600">
            Selected: <span className="font-medium">{file.name}</span>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading || !file}
          className="mt-6 px-6 py-2 bg-green-600 text-white rounded-lg shadow hover:bg-green-700 transition disabled:opacity-50"
        >
          {loading ? "Processing..." : "Upload & Verify"}
        </button>
      </form>

      {/* Error */}
      {error && (
        <div className="mt-6 bg-red-50 text-red-600 px-4 py-3 rounded-lg shadow w-full max-w-2xl text-center">
          ❌ {error}
        </div>
      )}

      {/* Result Section */}
      {result && (
        <div className="mt-10 bg-white shadow-lg rounded-2xl p-6 w-full max-w-3xl">
          {/* Extracted Data */}
          <h2 className="text-xl font-semibold mb-3 text-gray-800 flex items-center gap-2">
            Extracted Data
          </h2>
          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-sm border-collapse">
              <tbody>
                {Object.entries(result.extracted_data || {}).map(([key, value]) => (
                  <tr key={key} className="border-b last:border-none">
                    <td className="py-2 px-3 font-medium text-gray-600 capitalize bg-gray-50">
                      {key}
                    </td>
                    <td className="py-2 px-3 text-gray-800">{value || "N/A"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* DB Validation */}
          <h2 className="text-xl font-semibold my-4 text-gray-800 flex items-center gap-2">
            Verification Result
          </h2>
          {result.db_result?.valid ? (
            <div className="flex items-center gap-2 text-green-600 font-medium text-lg">
              <ShieldCheck className="w-6 h-6" /> ✅ Record Found in Database
            </div>
          ) : (
            <div className="flex items-center gap-2 text-red-600 font-medium text-lg">
              <XCircle className="w-6 h-6" /> ❌ Record Not Found in Database
            </div>
          )}

          {/* QR Demo */}
          {result.db_result?.valid && (
            <div className="mt-6 p-4 border rounded-lg flex items-center gap-4">
              <QrCode className="w-10 h-10 text-indigo-600" />
              <div>
                <p className="font-medium text-gray-800">
                  QR Code for Quick Verification
                </p>
                <p className="text-sm text-gray-500">
                  (In real certificates, this QR will be printed for instant
                  scanning & validation.)
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
