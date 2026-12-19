import express, { type RequestHandler } from 'express';

/**
 * SVGs can contain scripts, which would run on our origin if somebody opens the file directly.
 * The sandbox prevents that, showing them in an <img> still works.
 */
const CONTENT_SECURITY_POLICY = 'default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; sandbox';

/** Serves files uploaded by users */
export function serveUploads (directory: string, options: Parameters<typeof express.static>[1] = {}): RequestHandler {
    return express.static(directory, {
        ...options,
        setHeaders: res => {
            res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
            res.setHeader('X-Content-Type-Options', 'nosniff');
        }
    });
}
