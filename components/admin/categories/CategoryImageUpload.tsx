"use client";

import { useState, useRef } from "react";
import { UploadCloud, Link as LinkIcon, X, Loader2, Image as ImageIcon } from "lucide-react";

interface Props {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}

export function CategoryImageUpload({ value, onChange, disabled }: Props) {
  const [mode, setMode] = useState<"file" | "url">("file");
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("El archivo debe ser una imagen (JPG, PNG, WEBP, etc.)");
      return;
    }

    // Max 10MB
    if (file.size > 10 * 1024 * 1024) {
      setError("La imagen no debe superar los 10MB");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "categories"); // Stored in /public/uploads/categories

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Error al subir la imagen");
      }

      const data = await res.json();
      if (data.url) {
        onChange(data.url);
      } else {
        throw new Error("No se recibió la URL de la imagen");
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Error al subir la imagen");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  function handleDrag(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }

  const isLocalUpload = value?.startsWith("/uploads/categories");

  return (
    <div className="space-y-2">
      {/* Header & Tabs */}
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
          Imagen de la categoría
        </label>
        <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode("file")}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              mode === "file" ? "bg-white text-gray-900 shadow-xs font-semibold" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <UploadCloud size={13} />
            Subir archivo
          </button>
          <button
            type="button"
            onClick={() => setMode("url")}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              mode === "url" ? "bg-white text-gray-900 shadow-xs font-semibold" : "text-gray-500 hover:text-gray-900"
            }`}
          >
            <LinkIcon size={13} />
            Por URL
          </button>
        </div>
      </div>

      {/* Upload Zone / URL Input */}
      {mode === "file" ? (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onFileChange}
            disabled={disabled || uploading}
            className="hidden"
          />

          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploading && !disabled && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
              dragActive
                ? "border-primary bg-primary/5 scale-[1.01]"
                : "border-gray-200 hover:border-gray-300 bg-gray-50/50 hover:bg-gray-50"
            } ${disabled || uploading ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            {uploading ? (
              <div className="flex flex-col items-center justify-center py-2 gap-2 text-primary">
                <Loader2 size={24} className="animate-spin" />
                <span className="text-xs font-medium text-gray-600">Subiendo a /uploads/categories...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-1 gap-1.5">
                <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                  <UploadCloud size={20} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-700">
                    Haz clic para elegir imagen o arrástrala aquí
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Se guardará en carpeta separada <span className="font-mono text-gray-500">/uploads/categories</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <div className="relative">
            <input
              type="text"
              value={value}
              onChange={(e) => {
                setError(null);
                onChange(e.target.value);
              }}
              disabled={disabled}
              placeholder="https://ejemplo.com/imagen.jpg o /uploads/..."
              className="input w-full text-sm pl-8"
            />
            <LinkIcon size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>
          <p className="text-[11px] text-gray-400">
            Ingresa un enlace directo o ruta de imagen existente.
          </p>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-100 p-2 rounded-lg">
          {error}
        </p>
      )}

      {/* Preview Card */}
      {value ? (
        <div className="flex items-center gap-3 p-2.5 bg-gray-50 rounded-xl border border-gray-200/80">
          <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-white border border-gray-200 flex-shrink-0 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value}
              alt="Vista previa de categoría"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = "none";
              }}
            />
            <ImageIcon size={18} className="text-gray-300 absolute -z-10" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-700 truncate">
                {value.split("/").pop()}
              </span>
              {isLocalUpload && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium border border-emerald-200/60 whitespace-nowrap">
                  categories
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-400 truncate max-w-full font-mono mt-0.5">
              {value}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onChange("");
              setError(null);
            }}
            disabled={disabled}
            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
            title="Quitar imagen"
          >
            <X size={16} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
