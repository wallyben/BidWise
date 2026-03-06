/**
 * Drag-and-drop blueprint PDF upload component.
 * Phases 3: file upload with progress indicator.
 */
import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { projectsAPI } from "../utils/api";
import toast from "react-hot-toast";
import {
  DocumentArrowUpIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";

export default function BlueprintUpload({ projectId, onUploadComplete }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploaded, setUploaded] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles, rejectedFiles) => {
      if (rejectedFiles.length > 0) {
        toast.error("Only PDF files are supported.");
        return;
      }
      const file = acceptedFiles[0];
      if (!file) return;

      setUploading(true);
      setProgress(0);
      try {
        const { data } = await projectsAPI.uploadBlueprint(projectId, file, setProgress);
        setUploaded(true);
        toast.success(`Blueprint uploaded: ${data.page_count} pages processed.`);
        onUploadComplete(data);
      } catch (err) {
        const msg = err.response?.data?.detail || "Upload failed. Please try again.";
        toast.error(msg);
      } finally {
        setUploading(false);
      }
    },
    [projectId, onUploadComplete]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    disabled: uploading,
  });

  if (uploaded) {
    return (
      <div className="flex flex-col items-center justify-center p-10 border-2 border-green-300 rounded-xl bg-green-50">
        <CheckCircleIcon className="h-12 w-12 text-green-500 mb-3" />
        <p className="text-green-700 font-semibold">Blueprint uploaded successfully!</p>
        <p className="text-green-600 text-sm mt-1">You can now run the AI takeoff below.</p>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
        isDragActive
          ? "border-accent bg-blue-50"
          : "border-gray-300 bg-gray-50 hover:border-accent hover:bg-blue-50"
      } ${uploading ? "cursor-not-allowed opacity-70" : ""}`}
    >
      <input {...getInputProps()} />
      <DocumentArrowUpIcon
        className={`h-12 w-12 mb-4 ${isDragActive ? "text-accent" : "text-gray-400"}`}
      />

      {uploading ? (
        <div className="w-full max-w-xs">
          <p className="text-center text-sm text-gray-600 mb-3">Uploading blueprint…</p>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-accent h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-center text-xs text-gray-500 mt-2">{progress}%</p>
        </div>
      ) : (
        <>
          <p className="text-gray-700 font-semibold mb-1">
            {isDragActive ? "Drop your blueprint here!" : "Drop a PDF blueprint here"}
          </p>
          <p className="text-gray-400 text-sm mb-4">or click to browse</p>
          <span className="px-4 py-2 bg-accent text-white text-sm rounded-lg">
            Select PDF
          </span>
          <p className="text-xs text-gray-400 mt-4">
            Supports multi-page PDFs · Max 50 MB
          </p>
        </>
      )}
    </div>
  );
}
