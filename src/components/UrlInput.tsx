import React, { useState } from 'react';

interface UrlInputProps {
    onAnalyze: (url: string) => void;
    isLoading: boolean;
}

const UrlInput: React.FC<UrlInputProps> = ({ onAnalyze, isLoading }) => {
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');

    const validateGitHubUrl = (url: string): boolean => {
        console.log('🔍 Validating URL in component:', url);
        const githubCommitPattern = /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/commit\/[a-f0-9]+$/;
        const isValid = githubCommitPattern.test(url);
        console.log('✅ URL validation result:', isValid);
        return isValid;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        console.log('📝 Form submitted with URL:', url);
        setError('');

        if (!url.trim()) {
            console.log('❌ Empty URL submitted');
            setError('Please enter a GitHub commit URL');
            return;
        }

        if (!validateGitHubUrl(url)) {
            console.log('❌ Invalid URL format');
            setError('Please enter a valid GitHub commit URL (e.g., https://github.com/username/repo/commit/abc123)');
            return;
        }

        console.log('✅ URL validated, calling onAnalyze');
        onAnalyze(url);
    };

    return (
        <div className="url-input-container">
            <h1>Git Commit Analyzer</h1>
            <p>Enter a GitHub commit URL to get pros, cons, and advice about your commit</p>

            <form onSubmit={handleSubmit} className="url-form">
                <div className="input-group">
                    <input
                        type="url"
                        value={url}
                        onChange={(e) => {
                            console.log('📝 URL input changed:', e.target.value);
                            setUrl(e.target.value);
                        }}
                        placeholder="https://github.com/username/repo/commit/abc123..."
                        className="url-input"
                        disabled={isLoading}
                    />
                    <button
                        type="submit"
                        className="analyze-btn"
                        disabled={isLoading || !url.trim()}
                    >
                        {isLoading ? 'Analyzing...' : 'Analyze Commit'}
                    </button>
                </div>

                {error && <div className="error-message">{error}</div>}
            </form>
        </div>
    );
};

export default UrlInput;
