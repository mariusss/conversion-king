
import React, { useState, useEffect } from 'react';
import { Loader2, CheckCircle, Circle, ArrowRight, LayoutGrid, Users, Image as ImageIcon, Sparkles } from 'lucide-react';

export default function ContextualLoader() {
    const [progress, setProgress] = useState(0);
    const [seconds, setSeconds] = useState(0);
    const [stats, setStats] = useState({ reviews: 0, competitors: 0, images: 0 });

    const STEPS = [
        { label: "Initializing...", duration: 3000 },
        { label: "Fetching product images", duration: 8000 },
        { label: "Discovering competitors", duration: 7000 },
        { label: "Extracting competitor images", duration: 10000 },
        { label: "Analyzing visual patterns", duration: 15000 },
    ];

    const currentStepIndex = STEPS.findIndex((_, i) => {
        const timeSoFar = STEPS.slice(0, i + 1).reduce((acc, s) => acc + s.duration, 0) / 1000;
        return seconds < timeSoFar;
    });

    // Safety if over time
    const activeStep = currentStepIndex === -1 ? STEPS.length - 1 : currentStepIndex;

    useEffect(() => {
        const timer = setInterval(() => {
            setSeconds(s => s + 1);
        }, 1000);

        const progressTimer = setInterval(() => {
            setProgress(p => {
                if (p >= 98) return 98; // Hold at 98% until done
                // Nonlinear progress: fast at start, slow at end
                const increment = p < 30 ? 2 : p < 70 ? 1 : 0.5;
                return p + increment;
            });
        }, 500);

        // Fake Stat Counters
        const statsTimer = setInterval(() => {
            setStats(prev => ({
                reviews: Math.min(prev.reviews + Math.floor(Math.random() * 5), 128),
                competitors: Math.min(prev.competitors + (Math.random() > 0.8 ? 1 : 0), 12),
                images: Math.min(prev.images + (Math.random() > 0.7 ? 1 : 0), 24)
            }));
        }, 2000);

        return () => {
            clearInterval(timer);
            clearInterval(progressTimer);
            clearInterval(statsTimer);
        };
    }, []);

    const formatTime = (s: number) => {
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 font-sans">
            {/* Main Card Area */}
            <div className="max-w-md w-full text-center space-y-10">

                {/* Timer Circle */}
                <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90">
                        <circle
                            cx="64"
                            cy="64"
                            r="60"
                            stroke="#f3f4f6"
                            strokeWidth="4"
                            fill="transparent"
                        />
                        <circle
                            cx="64"
                            cy="64"
                            r="60"
                            stroke="#111827" // Black/Dark
                            strokeWidth="4"
                            fill="transparent"
                            strokeDasharray={2 * Math.PI * 60}
                            strokeDashoffset={2 * Math.PI * 60 * (1 - progress / 100)}
                            strokeLinecap="round"
                            className="transition-all duration-500 ease-out"
                        />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <ZapIcon className="w-5 h-5 text-gray-400 mb-1" />
                        <span className="text-3xl font-bold text-gray-900 font-mono tracking-tight">
                            {formatTime(seconds)}
                        </span>
                    </div>
                </div>

                {/* Main Heading */}
                <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Deep Analysis in Progress</h2>
                    <p className="text-gray-500 text-sm">Gathering reviews, competitors, and visual intelligence...</p>
                </div>

                {/* Linear Progress Bar */}
                <div className="space-y-2">
                    <div className="flex justify-between text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        <span>Progress</span>
                        <span>{Math.floor(progress)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gray-900 transition-all duration-300 ease-out"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <div className="flex justify-between text-[10px] text-gray-400">
                        <span>{STEPS[activeStep].label}...</span>
                        <span>Last checked: Just now</span>
                    </div>
                </div>

                {/* Steps List */}
                <div className="bg-gray-50 rounded-xl p-6 space-y-4 text-left border border-gray-100">
                    {STEPS.map((step, idx) => {
                        const isCompleted = idx < activeStep;
                        const isCurrent = idx === activeStep;
                        const isPending = idx > activeStep;

                        return (
                            <div key={idx} className={`flex items-start gap-4 ${isPending ? 'opacity-40' : 'opacity-100'}`}>
                                <div className="mt-0.5">
                                    {isCompleted ? (
                                        <CheckCircle className="w-5 h-5 text-green-600" />
                                    ) : isCurrent ? (
                                        <Loader2 className="w-5 h-5 text-gray-900 animate-spin" />
                                    ) : (
                                        <Circle className="w-5 h-5 text-gray-300" />
                                    )}
                                </div>
                                <div>
                                    <h4 className={`text-sm font-semibold ${isCurrent ? 'text-gray-900' : 'text-gray-600'}`}>
                                        {step.label}
                                    </h4>
                                    {isCurrent && (
                                        <p className="text-xs text-blue-600 mt-0.5 animate-pulse">Processing...</p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-8 pt-4 border-t border-gray-100">
                    <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">{stats.reviews}</div>
                        <div className="text-[10px] uppercase text-gray-400 font-bold tracking-wider mt-1">Reviews</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">{stats.competitors}</div>
                        <div className="text-[10px] uppercase text-gray-400 font-bold tracking-wider mt-1">Competitors</div>
                    </div>
                    <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">{stats.images}</div>
                        <div className="text-[10px] uppercase text-gray-400 font-bold tracking-wider mt-1">Images</div>
                    </div>
                </div>

                {/* Skip Button */}
                <button disabled className="w-full py-3 px-4 border border-gray-200 rounded-lg text-sm font-medium text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors">
                    Skip and continue <ArrowRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}

function ZapIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2A.5.5 0 0 1 14 2.6V7a1 1 0 0 0 1 1h8a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-1.39-.4V13a1 1 0 0 0-1-1H4a1 1 0 0 1-1-1z" />
        </svg>
    )
}
