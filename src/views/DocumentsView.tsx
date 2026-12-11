import React, { useState, useMemo } from 'react';
import { useVault } from '../context/VaultContext';
import { useConfirm } from '../context/DialogContext';
import { DocumentUploadModal } from '../components/documents/DocumentUploadModal';
import { DocumentDetailModal } from '../components/documents/DocumentDetailModal';
import { DocumentFolderModal } from '../components/documents/DocumentFolderModal';
import { GoogleDriveView } from '../components/documents/GoogleDriveView';
import type { DocumentRecord, LinkedEntityType } from '../types';
import {
  FolderLock,
  FolderPlus,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import { DriveToolsModal } from '../components/documents/DriveToolsModal';

export const DocumentsView: React.FC = () => {
  const {
    documents,
    documentFolders,
    deleteDocument,
    deleteDocumentFolder,
  } = useVault();

  const confirm = useConfirm();

  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [selectedEntityFilter, setSelectedEntityFilter] = useState<LinkedEntityType | 'all' | 'unlinked'>('all');
  const [fileTypeFilter, setFileTypeFilter] = useState<'all' | 'image' | 'pdf' | 'other'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isToolsModalOpen, setIsToolsModalOpen] = useState(false);
  const [toolsModalInitialTab, setToolsModalInitialTab] = useState<'scanner' | 'cleaner' | 'storage' | 'preferences'>('scanner');

  const handleBatchDeleteDocuments = async (docIds: string[]) => {
    for (const id of docIds) {
      await deleteDocument(id);
    }
  };

  // Total vault storage used
  const totalStorageBytes = useMemo(() => {
    return documents.reduce((sum, d) => sum + (d.fileSize || 0), 0);
  }, [documents]);

  const handleDeleteDoc = async (doc: DocumentRecord) => {
    const ok = await confirm({
      title: 'Delete Document',
      description: `Permanently remove "${doc.name}" from encrypted storage? This will unlink it from any transactions, loans, or assets.`,
      confirmText: 'Delete File',
      variant: 'danger',
    });
    if (ok) {
      await deleteDocument(doc.id);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    const folder = documentFolders.find((f) => f.id === folderId);
    const ok = await confirm({
      title: 'Delete Folder',
      description: `Delete folder "${folder?.name || 'Folder'}"? Any files inside will become unfiled, but not deleted.`,
      confirmText: 'Delete Folder',
      variant: 'danger',
    });
    if (ok) {
      await deleteDocumentFolder(folderId);
      if (activeFolderId === folderId) {
        setActiveFolderId('all');
      }
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 overflow-hidden w-full max-w-[1750px] mx-auto px-1 sm:px-2 space-y-2.5 anim-fade select-none">
      {/* ─────────────────────────────────────────────────────────────
          TOP APP BAR (Title + Action Buttons)
      ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 pt-0.5 shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-btn bg-pine-soft border border-line grid place-items-center text-pine-text">
              <FolderLock className="w-4 h-4" />
            </span>
            <h1 className="font-display font-extrabold text-[18px] sm:text-[22px] tracking-tight text-ink">
              Documents &amp; Drive
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pine-soft text-xs font-bold text-pine-text">
              <ShieldCheck className="w-3 h-3" /> AES-256
            </span>
          </div>
          <p className="text-sm text-muted mt-0.5 hidden sm:block">
            Private encrypted drive for receipts, property deeds, loan agreements, KYC, and policies
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFolderModalOpen(true)}
            className="px-3 py-1.5 sm:py-2 rounded-btn border border-line bg-card hover:bg-card2 text-ink text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            title="Create a new folder"
          >
            <FolderPlus className="w-3.5 h-3.5 text-mari" />
            <span>New Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="px-3.5 py-1.5 sm:py-2 rounded-btn bg-pine hover:bg-pine-strong text-white text-xs font-bold flex items-center gap-1.5 shadow-btn transition-all active:scale-[0.98] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MAIN VIEW: SOVEREIGN DRIVE HUB
      ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <GoogleDriveView
          documents={documents}
          folders={documentFolders}
          activeFolderId={activeFolderId}
          onSelectFolder={setActiveFolderId}
          selectedEntityFilter={selectedEntityFilter}
          onSelectEntityFilter={setSelectedEntityFilter}
          fileTypeFilter={fileTypeFilter}
          onSelectFileTypeFilter={setFileTypeFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onToggleViewMode={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
          onOpenDoc={(id) => setSelectedDocId(id)}
          onUploadClick={() => setIsUploadModalOpen(true)}
          onNewFolderClick={() => setIsFolderModalOpen(true)}
          onDeleteDoc={handleDeleteDoc}
          onDeleteFolder={handleDeleteFolder}
          totalStorageBytes={totalStorageBytes}
        />
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODALS & DIALOGS
      ───────────────────────────────────────────────────────────── */}
      {/* Upload Document Modal */}
      {isUploadModalOpen && (
        <DocumentUploadModal
          isOpen={isUploadModalOpen}
          onClose={() => setIsUploadModalOpen(false)}
          defaultFolderId={activeFolderId !== 'all' ? activeFolderId : undefined}
          onUploaded={(doc) => {
            if (doc.folderId && doc.folderId !== 'unfiled' && activeFolderId !== 'all' && activeFolderId !== doc.folderId) {
              setActiveFolderId(doc.folderId);
            }
          }}
        />
      )}

      {/* New Folder Modal */}
      {isFolderModalOpen && (
        <DocumentFolderModal
          isOpen={isFolderModalOpen}
          onClose={() => setIsFolderModalOpen(false)}
        />
      )}

      {/* Document Detail & Link Manager Lightbox */}
      {selectedDocId && (
        <DocumentDetailModal
          documentId={selectedDocId}
          isOpen={Boolean(selectedDocId)}
          onClose={() => setSelectedDocId(null)}
        />
      )}

      {/* Sovereign Drive Tools Modal (Integrity Scanner, Cleaner, Storage Analytics) */}
      {isToolsModalOpen && (
        <DriveToolsModal
          isOpen={isToolsModalOpen}
          onClose={() => setIsToolsModalOpen(false)}
          initialTab={toolsModalInitialTab}
          documents={documents}
          onDeleteDocuments={handleBatchDeleteDocuments}
          totalStorageBytes={totalStorageBytes}
        />
      )}
    </div>
  );
};
