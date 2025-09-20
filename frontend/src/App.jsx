import { useState } from "react";
import { CloudUpload } from "lucide-react";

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
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col items-center justify-center p-6 relative">
      <h1 className="text-3xl font-bold mb-8 text-gray-800">
        Certificate OCR Extractor
      </h1>

      {/* Upload Box */}
      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="w-full max-w-2xl bg-white border-2 border-dashed border-gray-300 rounded-2xl shadow-sm flex flex-col items-center justify-center p-10 relative"
      >
        <CloudUpload className="w-16 h-16 text-gray-500 mb-4" />
        <p className="text-lg font-medium text-gray-700">
          Drag, Upload or Paste images
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Supported: JPG, PNG, JPEG, GIF, JFIF, PDF (up to 10MB)
        </p>

        <label className="mt-6">
          <span className="px-6 py-2 bg-black text-white rounded-lg shadow cursor-pointer hover:bg-gray-800 transition">
            Browse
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
          className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700 transition disabled:opacity-50"
        >
          Upload & Extract
        </button>
      </form>

      <p className="text-xs text-gray-500 mt-3 italic">
        * Data security comes first – We’ll never sell, store or share your data
      </p>

      {/* Error */}
      {error && <div className="mt-4 text-red-600 font-medium">{error}</div>}

      {/* Result */}
      {result && (
        <div className="mt-8 bg-white shadow-md rounded-xl p-6 w-full max-w-2xl text-left">
          {/* Extracted Data */}
          <h2 className="text-xl font-semibold mb-3 text-gray-800">Extracted Data</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-gray-200 rounded-md">
              <tbody>
                {Object.entries(result.extracted_data || {}).map(([key, value]) => (
                  <tr key={key} className="border-b border-gray-100 last:border-none">
                    <td className="py-2 px-3 font-medium text-gray-600 capitalize">{key}</td>
                    <td className="py-2 px-3 text-gray-800">
                      {value || <span className="italic text-gray-400">N/A</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Database Verification */}
          <h2 className="text-xl font-semibold my-4 text-gray-800">Verification Result</h2>
          {result.db_result?.valid ? (
            <div className="text-green-600 font-medium">
              ✅ Record Found in Database
            </div>
          ) : (
            <div className="text-red-600 font-medium">
              ❌ Record Not Found in Database
            </div>
          )}
        </div>
      )}

      {/* Full-page Loader */}
      {loading && (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-black bg-opacity-70 z-50">
          <svg
            className="animate-spin h-24 w-24 text-yellow-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="white"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="gold"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            ></path>
          </svg>
          <span className="mt-4 text-white text-lg font-semibold">
            Extracting & Verifying...
          </span>
        </div>
      )}
    </div>
  );
}

export default App;
