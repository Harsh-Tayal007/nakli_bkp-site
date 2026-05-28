import { useEffect, useRef } from "react";

export function StreakToast({ days, xp = 2, rankUp = null, onDismiss, autoClose = 5000 }) {
    const ref = useRef(null);

    useEffect(() => {
        // animate progress bar in after mount
        const bar = ref.current?.querySelector(".streak-progress-fill");
        if (bar) {
            const pct = Math.min(((days % 7) / 7) * 100, 100) || 100;
            requestAnimationFrame(() => {
                requestAnimationFrame(() => { bar.style.width = pct + "%"; });
            });
        }

        const timer = setTimeout(() => {
            ref.current?.classList.add("hiding");
            setTimeout(onDismiss, 300);
        }, autoClose);

        return () => clearTimeout(timer);
    }, [autoClose, onDismiss, days]);

    const handleClose = () => {
        ref.current?.classList.add("hiding");
        setTimeout(onDismiss, 300);
    };

    const milestone =
        days === 7 ? "Week streak! 🏅" :
            days === 30 ? "Month streak! 🏆" :
                days === 100 ? "Legend! 💎" : null;

    return (
        <div className="streak-toast-wrapper">
            <div ref={ref} className="streak-toast">

                {/* Animated flame icon */}
                <div className="streak-flame-icon">
                    <svg viewBox="0 0 24 24" fill="none" width="24" height="24">
                        <path
                            className="flame-base"
                            d="M12 2 C10 6 7 8 7 12 C7 15.3 9.2 18 12 18 C14.8 18 17 15.3 17 12 C17 8 14 6 12 2Z"
                            fill="#f97316"
                        />
                        <path
                            className="flame-inner"
                            d="M12 6 C11 9 9.5 10.5 9.5 13 C9.5 14.9 10.6 16 12 16 C13.4 16 14.5 14.9 14.5 13 C14.5 10.5 13 9 12 6Z"
                            fill="#fbbf24"
                        />
                        <path
                            className="flame-tip"
                            d="M12 7 C11.5 9 10.5 10 10.5 12 C10.5 13.4 11.1 14 12 14 C12.9 14 13.5 13.4 13.5 12 C13.5 10 12.5 9 12 7Z"
                            fill="#fef08a"
                        />
                    </svg>
                </div>

                {/* Content */}
                <div className="streak-body">
                    <p className="streak-title">
                        {milestone ?? "Daily streak"}
                    </p>
                    <div className="streak-row">
                        <span className="streak-count">{days}</span>
                        <span className="streak-label">
                            {days === 1 ? "day — great start!" : "days on fire"}
                        </span>
                    </div>
                    <div className="streak-xp">+{xp} XP earned{rankUp ? ` · ${rankUp}!` : ""}</div>
                    <div className="streak-progress-bg">
                        <div className="streak-progress-fill" style={{ width: "0%" }} />
                    </div>
                </div>

                <button className="streak-close" onClick={handleClose} aria-label="Dismiss">×</button>
            </div>
        </div>
    );
}