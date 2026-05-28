import React, { useEffect, useState } from 'react';
import { X, ArrowRight, CheckCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface SuccessModalProps {
    isOpen: boolean;
    onClose: () => void;
    asin: string | null;
}

export default function SuccessModal({ isOpen, onClose, asin }: SuccessModalProps) {
    const router = useRouter();
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setIsVisible(true);
        } else {
            setTimeout(() => setIsVisible(false), 300);
        }
    }, [isOpen]);

    if (!isOpen && !isVisible) return null;

    return (
        <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0'}`}>
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className={`relative bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden transform transition-all duration-300 ${isOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'}`}>

                {/* Decorative Support */}
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 to-emerald-500"></div>

                <div className="p-8 text-center">
                    {/* Success Icon Animation */}
                    <div className="mx-auto mb-6 relative">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto animate-bounce-soft">
                            <CheckCircle className="w-10 h-10 text-green-600" />
                        </div>
                        <Sparkles className="w-6 h-6 text-yellow-400 absolute top-0 right-1/4 animate-pulse" />
                    </div>

                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Analysis Ready!</h3>
                    <p className="text-gray-500 mb-8">
                        We've successfully gathered and analyzed all data for <span className="font-mono font-medium text-gray-700 bg-gray-100 px-1 rounded">{asin}</span>.
                    </p>

                    <div className="space-y-3">
                        <button
                            onClick={() => router.push(`/dashboard/${asin}`)}
                            className="w-full py-3.5 bg-black text-white rounded-xl font-semibold shadow-lg hover:bg-gray-800 transition-all flex items-center justify-center gap-2 group"
                        >
                            View Analysis
                            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                        </button>

                        <button
                            onClick={onClose}
                            className="w-full py-3 text-gray-400 hover:text-gray-600 text-sm font-medium transition-colors"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
