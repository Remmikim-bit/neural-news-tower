import React, { type ReactNode } from 'react';

interface NewsFeedLayoutProps {
    leftColumn: ReactNode;
    centerColumn: ReactNode;
    rightColumn: ReactNode;
}

export const NewsFeedLayout: React.FC<NewsFeedLayoutProps> = ({
    leftColumn,
    centerColumn,
    rightColumn,
}) => {
    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 border-t border-slate-200 dark:border-slate-800">
                {/* Left Column: Daily Briefing / Feed */}
                <aside className="lg:col-span-3 border-r border-slate-200 dark:border-slate-800">
                    {leftColumn}
                </aside>

                {/* Center Column: Main Feature */}
                <main className="lg:col-span-6 border-r border-slate-200 dark:border-slate-800">
                    {centerColumn}
                </main>

                {/* Right Column: Blindspot / Sidebar */}
                <aside className="lg:col-span-3">
                    {rightColumn}
                </aside>
            </div>
        </div>
    );
};
