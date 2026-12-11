import React, { useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Loader2, RotateCcw, Upload, X } from 'lucide-react';
import type { UploadedDocFile } from '../types/briefing';

interface UploadPanelProps {
  files: UploadedDocFile[];
  isAnalyzing: boolean;
  errorMessage: string | null;
  isShowingSample: boolean;
  onAddFiles: (newFiles: FileList | File[]) => void;
  onRemoveFile: (id: string) => void;
  onClearFiles: () => void;
  onAnalyze: () => void;
  onRestoreSample: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

export const UploadPanel: React.FC<UploadPanelProps> = ({
  files,
  isAnalyzing,
  errorMessage,
  isShowingSample,
  onAddFiles,
  onRemoveFile,
  onClearFiles,
  onAnalyze,
  onRestoreSample,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAnalyzing) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isAnalyzing) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
      e.target.value = '';
    }
  };

  const hasFiles = files.length > 0;

  return (
    <section
      id="upload-section"
      aria-labelledby="upload-card-title"
      className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 id="upload-card-title" className="text-base font-bold text-slate-900">
          서류 올리기
        </h2>
        {hasFiles && !isAnalyzing && (
          <button
            type="button"
            onClick={onClearFiles}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            전체 지우기
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        onChange={handleFileChange}
        className="sr-only"
        aria-label="진료 서류 파일 선택"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => !isAnalyzing && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isAnalyzing) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
          isDragging
            ? 'border-[#1E3A8A] bg-[#EEF2FF]'
            : 'border-slate-300 hover:border-slate-400 bg-slate-50/50 hover:bg-slate-50'
        } ${isAnalyzing ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-700">
          <Upload className="w-4 h-4" />
        </div>
        <p className="text-sm sm:text-[15px] font-bold text-slate-900">
          사진 찍기 · 파일 고르기
        </p>
        <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
          진단서, 진료비 세부내역서, 영수증 · 사진 또는 PDF · 여러 장 가능
        </p>
      </div>

      {hasFiles && (
        <ul className="mt-4 space-y-2" aria-label="선택된 서류 목록">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2"
            >
              {file.previewUrl ? (
                <img
                  src={file.previewUrl}
                  alt={file.name}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                  {file.mimeType === 'application/pdf' ? (
                    <FileText className="w-4 h-4 text-[#1E3A8A]" />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-slate-500" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 truncate">{file.name}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => onRemoveFile(file.id)}
                aria-label={`${file.name} 삭제`}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed"
        >
          {errorMessage}
        </div>
      )}

      <button
        type="button"
        disabled={!hasFiles || isAnalyzing}
        onClick={onAnalyze}
        className={`mt-4 w-full min-h-[46px] rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
          !hasFiles
            ? 'bg-[#8E9DC8] cursor-not-allowed'
            : isAnalyzing
            ? 'bg-[#1E3A8A]/90 cursor-wait'
            : 'bg-[#1E3A8A] hover:bg-[#172E6E] active:scale-[0.99] cursor-pointer shadow-xs'
        }`}
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>서류 읽고 정리하는 중...</span>
          </>
        ) : (
          <span>브리핑 받기{hasFiles ? ` (${files.length}장)` : ''}</span>
        )}
      </button>

      {!isShowingSample && (
        <button
          type="button"
          onClick={onRestoreSample}
          className="mt-2.5 w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>예시 브리핑 다시 보기</span>
        </button>
      )}

      <p className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
        이름·주민번호·주소·연락처·병원 등록번호·병원 이름은 결과에 나오지 않습니다. 올린 파일은 이
        화면에서만 쓰고 저장하지 않습니다.
      </p>
    </section>
  );
};
