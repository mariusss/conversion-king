import { useRef, useEffect, useState } from 'react';

interface Point {
    x: number;
    y: number;
}

interface DrawingCanvasProps {
    paths: Point[][];
    setPaths: React.Dispatch<React.SetStateAction<Point[][]>>;
    readOnly?: boolean;
}

export function DrawingCanvas({ paths, setPaths, readOnly = false }: DrawingCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentPath, setCurrentPath] = useState<Point[]>([]);

    // Redraw whenever paths or currentPath changes
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Drawing settings
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // User requested a "brush" to "color on top"
        ctx.lineWidth = 40; // Much thicker brush
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)'; // Red-500 with 50% opacity

        // Helper to draw a path
        const drawPath = (points: Point[]) => {
            if (points.length < 2) {
                // Draw a dot if it's just a click
                if (points.length === 1) {
                    ctx.beginPath();
                    ctx.arc(points[0].x * canvas.width, points[0].y * canvas.height, ctx.lineWidth / 2, 0, Math.PI * 2);
                    ctx.fillStyle = ctx.strokeStyle;
                    ctx.fill();
                }
                return;
            }
            ctx.beginPath();
            // Scale normalized points back to canvas dimensions
            ctx.moveTo(points[0].x * canvas.width, points[0].y * canvas.height);
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i].x * canvas.width, points[i].y * canvas.height);
            }
            ctx.stroke();
        };

        // Draw saved paths
        paths.forEach(drawPath);

        // Draw current path
        drawPath(currentPath);

    }, [paths, currentPath]);

    // Resize canvas on mount
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // simple resizing to match parent
        const parent = canvas.parentElement;
        if (parent) {
            canvas.width = parent.clientWidth;
            canvas.height = parent.clientHeight;
        }
    }, []);

    const getPoint = (e: React.MouseEvent<HTMLCanvasElement>): Point => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();

        // Return normalized coordinates (0-1)
        return {
            x: (e.clientX - rect.left) / canvas.width,
            y: (e.clientY - rect.top) / canvas.height
        };
    };

    const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (readOnly) return;
        setIsDrawing(true);
        const point = getPoint(e);
        setCurrentPath([point]);
    };

    const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!isDrawing || readOnly) return;
        const point = getPoint(e);
        setCurrentPath(prev => [...prev, point]);
    };

    const stopDrawing = () => {
        if (!isDrawing) return;
        setIsDrawing(false);
        if (currentPath.length > 0) {
            setPaths(prev => [...prev, currentPath]);
        }
        setCurrentPath([]);
    };

    return (
        <canvas
            ref={canvasRef}
            className={`absolute inset-0 z-50 touch-none ${readOnly ? 'pointer-events-none' : 'cursor-pointer'}`}
            onMouseDown={readOnly ? undefined : startDrawing}
            onMouseMove={readOnly ? undefined : draw}
            onMouseUp={readOnly ? undefined : stopDrawing}
            onMouseLeave={readOnly ? undefined : stopDrawing}
        />
    );
}
