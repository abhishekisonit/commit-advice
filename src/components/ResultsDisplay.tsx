import React from 'react';

export interface AnalysisResult {
    pros: string[];
    cons: string[];
    advice: string[];
    summary: string;
}

interface ResultsDisplayProps {
    result: AnalysisResult;
    commitInfo: {
        message: string;
        author: string;
        date: string;
        filesChanged: number;
    };
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result, commitInfo }) => {
    return (
        <div className="results-container">
            <div className="commit-info">
                <h2>Commit Analysis Results</h2>
                <div className="commit-details">
                    <p><strong>Message:</strong> {commitInfo.message}</p>
                    <p><strong>Author:</strong> {commitInfo.author}</p>
                    <p><strong>Date:</strong> {new Date(commitInfo.date).toLocaleString()}</p>
                    <p><strong>Files Changed:</strong> {commitInfo.filesChanged}</p>
                </div>
            </div>

            <div className="analysis-results">
                <div className="result-section pros">
                    <h3>✅ Pros</h3>
                    <ul>
                        {result.pros.map((pro, index) => (
                            <li key={index}>{pro}</li>
                        ))}
                    </ul>
                </div>

                <div className="result-section cons">
                    <h3>❌ Cons</h3>
                    <ul>
                        {result.cons.map((con, index) => (
                            <li key={index}>{con}</li>
                        ))}
                    </ul>
                </div>

                <div className="result-section advice">
                    <h3>💡 Advice</h3>
                    <ul>
                        {result.advice.map((advice, index) => (
                            <li key={index}>{advice}</li>
                        ))}
                    </ul>
                </div>

                <div className="result-section summary">
                    <h3>📋 Summary</h3>
                    <p>{result.summary}</p>
                </div>
            </div>
        </div>
    );
};

export default ResultsDisplay;
