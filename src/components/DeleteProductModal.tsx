import React from 'react';
import { AlertModal } from '@/components/ui/AlertModal';

interface DeleteProductModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    asin: string | null;
    type?: 'product' | 'folder';
}

export default function DeleteProductModal({ isOpen, onClose, onConfirm, asin, type = 'product' }: DeleteProductModalProps) {
    const itemLabel = type === 'folder' ? 'library folder' : 'product';
    const title = type === 'folder' ? 'Delete Library Folder?' : 'Delete Product?';

    const message = (
        <span>
            Are you sure you want to delete the {itemLabel} <span className="font-mono font-bold text-gray-900">{asin}</span>?
            <br />This action cannot be undone.
        </span>
    );

    return (
        <AlertModal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            message={message}
            variant="error"
            onConfirm={onConfirm}
            confirmText="Delete"
            cancelText="Cancel"
            isDestructive={true}
        />
    );
}
