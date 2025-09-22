import { useState, useRef, useEffect } from "react";
import { CloudUpload, ShieldCheck, XCircle, QrCode } from "lucide-react";

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // ✅ Correct ref declaration
  const resultRef = useRef(null);

  // Auto-scroll when new result is displayed
  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [result]);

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
    if (!file) return setError("Please upload a certificate.");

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
      <header className="text-center mb-10">
        <h1 className="text-4xl font-extrabold text-gray-800 tracking-tight">
          Certificate Authenticity{" "}
          <span className="text-indigo-600">Verifier</span>
        </h1>
        <p className="mt-3 text-gray-600 max-w-xl mx-auto">
          Upload your certificate to check authenticity using OCR + DB + Forgery
          check.
        </p>
      </header>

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

        <button
          type="submit"
          disabled={loading || !file}
          className="mt-6 px-6 py-2 bg-green-600 text-white rounded-lg shadow hover:bg-green-700 transition disabled:opacity-50"
        >
          {loading ? "Processing..." : "Upload & Verify"}
        </button>

        {/* ✅ Loader Spinner */}
        {loading && (
          <div className="mt-6 flex justify-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
      </form>

      {error && (
        <div className="mt-6 bg-red-50 text-red-600 px-4 py-3 rounded-lg shadow w-full max-w-2xl text-center">
          ❌ {error}
        </div>
      )}

      {result && (
        <div
          ref={resultRef}
          className="mt-10 bg-white shadow-lg rounded-2xl p-6 w-full max-w-3xl"
        >
          <h2 className="text-xl font-semibold mb-3 text-gray-800 flex items-center gap-2">
            Extracted Data
          </h2>
          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-sm border-collapse">
              <tbody>
                {Object.entries(result.extracted_data || {}).map(
                  ([key, value]) => (
                    <tr key={key} className="border-b last:border-none">
                      <td className="py-2 px-3 font-medium text-gray-600 capitalize bg-gray-50">
                        {key}
                      </td>
                      <td className="py-2 px-3 text-gray-800">
                        {value || "N/A"}
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>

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

          

          {result.forgery_assessment_gemini && (
            <div className="mt-6 bg-white border rounded-lg p-4 shadow">
              <h2 className="text-xl font-semibold mb-3 text-gray-800">
                Ai Forgery Assessment
              </h2>

              <div className="mb-2">
                <span className="font-medium">Overall Verdict:</span>{" "}
                <span
                  className={
                    result.forgery_assessment_gemini.overall_verdict ===
                    "likely_forged"
                      ? "text-red-600"
                      : "text-green-600"
                  }
                >
                  {result.forgery_assessment_gemini.overall_verdict.replaceAll(
                    "_",
                    " "
                  )}
                </span>
              </div>

              <h3 className="font-medium mt-2 mb-1">Scores:</h3>
              <ul className="list-disc list-inside text-gray-700">
                {Object.entries(
                  result.forgery_assessment_gemini.scores
                ).map(([key, value]) => (
                  <li key={key}>
                    {key.replaceAll("_", " ")}: {(value * 100).toFixed(0)}%
                  </li>
                ))}
              </ul>

              {result.forgery_assessment_gemini.explanation && (
                <div className="mt-2 text-gray-600">
                  <span className="font-medium">Explanation:</span>{" "}
                  {result.forgery_assessment_gemini.explanation}
                </div>
              )}
            </div>
          )}

        </div>
      )}
    </div>
  );
}

export default App;
