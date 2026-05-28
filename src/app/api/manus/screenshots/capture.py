import sys
import time
import os
from playwright.sync_api import sync_playwright

def capture_frames_watch(video_url, output_paths, timecodes=None):
    print(f"Starting watch page capture for URL: {video_url}")
    
    # Extract video ID
    video_id = None
    if "youtu.be/" in video_url:
        video_id = video_url.split("youtu.be/")[1].split("?")[0].split("&")[0]
    elif "watch?v=" in video_url:
        video_id = video_url.split("watch?v=")[1].split("&")[0]
    elif "embed/" in video_url:
        video_id = video_url.split("embed/")[1].split("?")[0]
        
    if not video_id:
        print("Error: Could not extract YouTube video ID.")
        return False
        
    watch_url = f"https://www.youtube.com/watch?v={video_id}"
    print(f"Using watch URL: {watch_url}")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=["--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage"]
            )
            context = browser.new_context(
                user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                viewport={"width": 1280, "height": 720}
            )
            page = context.new_page()
            
            # Go to watch URL
            page.goto(watch_url)
            print("Page loaded. Title:", page.title())
            time.sleep(2)
            
            # Handle Cookie Consent if present
            try:
                accept_button = page.locator("button:has-text('Accept all'), button:has-text('Agree'), button:has-text('I agree'), button:has-text('Consent')").first
                if accept_button.is_visible():
                    print("Clicking cookie consent button...")
                    accept_button.click()
                    time.sleep(3)
            except Exception as e:
                print("Cookie consent check error:", e)

            # Wait for video element
            try:
                page.wait_for_selector("video", timeout=15000)
                print("Video element found on watch page.")
            except Exception as e:
                print("Timeout waiting for video element on watch page.")
                browser.close()
                return False
                
            # Try to play the video
            try:
                page.evaluate("document.querySelector('video').play()")
                time.sleep(1)
            except Exception as e:
                print("Error calling video.play():", e)
                
            # Inject CSS using textContent to bypass Trusted Types policy
            css_inject = """
            const style = document.createElement('style');
            style.textContent = `
              #masthead-container, #sidebar, #content-container, ytd-merch-shelf-renderer, 
              #comments, #related, ytd-watch-metadata, #info, #meta, #action-panels {
                display: none !important;
              }
              .ytp-chrome-top, .ytp-chrome-bottom, .ytp-gradient-top, .ytp-gradient-bottom, 
              .ytp-pause-overlay, .ytp-bezel, .ytp-watermark, .ytp-large-play-button,
              .ytp-youtube-button, .ytp-error-screen {
                display: none !important;
              }
            `;
            document.head.appendChild(style);
            """
            page.evaluate(css_inject)
            
            # Get duration of video
            duration = None
            for _ in range(30):
                duration = page.evaluate("document.querySelector('video').duration")
                if duration and duration > 0 and not float('nan') == duration:
                    break
                time.sleep(0.5)
                
            if not duration or float('nan') == duration:
                print("Could not get video duration, using default 120s.")
                duration = 120
                
            print(f"Video duration is {duration} seconds.")
            
            # Decide timestamps
            if timecodes and len(timecodes) >= 5:
                print(f"Using custom timestamps: {timecodes}")
                # Ensure they are within video duration
                timecodes = [min(float(t), duration - 0.5) for t in timecodes]
            else:
                # Default percentages
                print("Using default percentage-based timestamps")
                timecodes = [duration * 0.15, duration * 0.33, duration * 0.50, duration * 0.66, duration * 0.83]
            
            for idx, t in enumerate(timecodes):
                print(f"Seeking to {t:.2f}s...")
                page.evaluate(f"const v = document.querySelector('video'); v.currentTime = {t}; v.pause();")
                
                # Wait for frame to render
                time.sleep(2.0)
                
                # Capture video screenshot
                output_path = output_paths[idx]
                
                # Ensure parent directory exists
                parent_dir = os.path.dirname(output_path)
                if parent_dir and not os.path.exists(parent_dir):
                    os.makedirs(parent_dir, exist_ok=True)
                    
                video_locator = page.locator("video")
                video_locator.screenshot(path=output_path)
                print(f"Saved frame {idx+1} to {output_path}")
                
            browser.close()
            return True
    except Exception as err:
        print(f"Fatal error during capture: {err}")
        return False

if __name__ == "__main__":
    if len(sys.argv) < 7:
        print("Usage: python capture.py <video_url> <out_a> <out_b> <out_c> <out_d> <out_e> [t1] [t2] [t3] [t4] [t5]")
        sys.exit(1)
        
    url = sys.argv[1]
    outputs = [sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6]]
    
    custom_timecodes = None
    if len(sys.argv) >= 12:
        try:
            custom_timecodes = [float(sys.argv[7]), float(sys.argv[8]), float(sys.argv[9]), float(sys.argv[10]), float(sys.argv[11])]
        except Exception as e:
            print("Failed to parse custom timecode arguments:", e)
            
    success = capture_frames_watch(url, outputs, custom_timecodes)
    if success:
        print("SUCCESS")
        sys.exit(0)
    else:
        print("FAILED")
        sys.exit(1)
