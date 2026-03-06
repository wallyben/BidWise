/**
 * Phase 3: Drag-and-drop blueprint upload.
 * Accepts PDF, PNG, or JPEG — shows upload progress + page thumbnails.
 */
import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import api from "../utils/api";
import Spinner from "./ui/Spinner";
import { toast } from "react-toastify";
import { CloudArrowUpIcon, DocumentIcon } from "@heroicons/react/24/outline";

export default function BlueprintUpload({ projectId, onUploadComplete }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pages, setPages] = useState([]);

  const onDrop = useCallback(
    async (accepted) => {
      if (!accepted.length) return;
      const file = accepted[0];
      setUploading(true);
      setProgress(0);

      const formData = new FormData();
      formData.append("file", file);

      try {
        const { data } = await api.post(`/projects/${projectId}/upload`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (e) => {
            setProgress(Math.round((e.loaded * 100) / e.total));
          },
        });
        setPages(data.pages);
        toast.success(`Uploaded ${data.pages.length} page(s)!`);
        onUploadComplete(data.pages);
      } catch (err) {
        toast.error(err.response?.data?.detail || "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [projectId, onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"] },
    maxFiles: 1,
    disabled: uploading,
  });

  return (
    <div>
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition
          ${isDragActive ? "border-brand-500 bg-brand-50" : "border-gray-300 hover:border-brand-400 hover:bg-gray-50"}
          ${uploading ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <input {...getInputProps()} />
        <CloudArrowUpIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        {isDragActive ? (
          <p className="text-brand-600 font-medium">Drop the file here…</p>
        ) : (
          <>
            <p className="font-medium text-gray-700">Drag &amp; drop your blueprint here</p>
            <p className="text-sm text-gray-500 mt-1">or click to browse — PDF, PNG, or JPEG</p>
          </>
        )}
      </div>

      {/* Upload progress */}
      {uploading && (
        <div className="mt-4">
          <div className="flex items-center gap-3 mb-2">
            <Spinner size="sm" />
            <span className="text-sm text-gray-600">Uploading… {progress}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-600 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Page thumbnails */}
      {pages.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            Blueprint pages ({pages.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {pages.map((p) => (
              <div key={p.page_number} className="relative group">
                <img
                  src={p.image_url}
                  alt={`Page ${p.page_number + 1}`}
                  className="w-full h-24 object-cover rounded-lg border border-gray-200"
                  onError={(e) => { e.target.style.display = "none"; }}
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition rounded-lg flex items-center justify-center">
                  <DocumentIcon className="w-6 h-6 text-white" />
                </div>
                <span className="text-xs text-gray-500 mt-1 block text-center">
                  Page {p.page_number + 1}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
