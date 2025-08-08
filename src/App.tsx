import React, { useState } from 'react';
import './App.css';
import UrlInput from './components/UrlInput';
import ResultsDisplay from './components/ResultsDisplay';
import type { AnalysisResult } from './components/ResultsDisplay';
import LoadingSpinner from './components/LoadingSpinner';
import { parseGitHubUrl } from './utils/urlParser';
import { githubApi } from './services/githubApi';
import type { CommitAnalysis } from './services/githubApi';

function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [commitInfo, setCommitInfo] = useState<any>(null);
  const [commitAnalysis, setCommitAnalysis] = useState<CommitAnalysis | null>(null);

  const analyzeCommit = async (url: string) => {
    console.log('🚀 Starting commit analysis for URL:', url);
    setIsLoading(true);
    setError(null);
    setResult(null);
    setCommitInfo(null);
    setCommitAnalysis(null);

    try {
      // Parse the GitHub URL
      console.log('📝 Parsing GitHub URL...');
      const parsedUrl = parseGitHubUrl(url);
      if (!parsedUrl) {
        console.error('❌ Invalid GitHub URL format');
        throw new Error('Invalid GitHub commit URL');
      }
      console.log('✅ URL parsed successfully:', parsedUrl);

      // Fetch commit data and diff from GitHub API
      console.log('🌐 Fetching commit data and diff from GitHub API...');
      const analysis: CommitAnalysis = await githubApi.getCommitWithDiff(parsedUrl);

      console.log('✅ Commit analysis received:', {
        sha: analysis.commit.sha,
        message: analysis.commit.commit.message,
        filesChanged: analysis.commit.files.length,
        functionChanges: analysis.diff.summary.functionChanges,
        totalAdditions: analysis.diff.summary.totalAdditions,
        totalDeletions: analysis.diff.summary.totalDeletions
      });

      // Store the full analysis for detailed inspection
      setCommitAnalysis(analysis);

      // Create analysis result based on the actual diff data
      console.log('🤖 Creating analysis result based on diff data...');
      const analysisResult = createAnalysisFromDiff(analysis);
      console.log('✅ Analysis result created:', analysisResult);

      setCommitInfo({
        message: analysis.commit.commit.message,
        author: analysis.commit.commit.author.name,
        date: analysis.commit.commit.author.date,
        filesChanged: analysis.commit.files.length,
        functionChanges: analysis.diff.summary.functionChanges,
        additions: analysis.diff.summary.totalAdditions,
        deletions: analysis.diff.summary.totalDeletions
      });

      setResult(analysisResult);
      console.log('🎉 Analysis completed successfully!');

    } catch (err: any) {
      console.error('💥 Error during analysis:', err);
      setError(err.message || 'An error occurred while analyzing the commit');
    } finally {
      console.log('🏁 Analysis process finished');
      setIsLoading(false);
    }
  };

  const createAnalysisFromDiff = (analysis: CommitAnalysis): AnalysisResult => {
    const { diff, commit } = analysis;
    const pros: string[] = [];
    const cons: string[] = [];
    const advice: string[] = [];

    // Analyze commit message
    const message = commit.commit.message;
    if (message.includes('feat:') || message.includes('fix:') || message.includes('docs:')) {
      pros.push('Good use of conventional commit format');
    } else {
      cons.push('Consider using conventional commit format (feat:, fix:, docs:, etc.)');
      advice.push('Use conventional commit format for better project history');
    }

    // Analyze file changes
    if (diff.files.length === 1) {
      pros.push('Focused commit with single file change');
    } else if (diff.files.length > 5) {
      cons.push('Large commit with many file changes - consider breaking into smaller commits');
      advice.push('Break large commits into smaller, focused changes');
    }

    // Analyze function changes
    if (diff.summary.functionChanges > 0) {
      pros.push(`Good function-level changes detected (${diff.summary.functionChanges} functions)`);

      // Analyze specific function changes
      diff.files.forEach(file => {
        file.functions.forEach(func => {
          if (func.name.includes('test') || func.name.includes('Test')) {
            pros.push('Includes test-related changes');
          }
          if (func.name.includes('handle') || func.name.includes('on')) {
            pros.push('Event handler changes detected');
          }
        });
      });
    } else {
      cons.push('No function-level changes detected - may be configuration or documentation changes');
    }

    // Analyze additions vs deletions
    const changeRatio = diff.summary.totalAdditions / (diff.summary.totalAdditions + diff.summary.totalDeletions);
    if (changeRatio > 0.8) {
      pros.push('Mostly additive changes - good for new features');
    } else if (changeRatio < 0.2) {
      pros.push('Mostly deletion changes - good for cleanup');
    }

    // Add general advice
    if (diff.summary.totalAdditions + diff.summary.totalDeletions > 100) {
      advice.push('Large change detected - consider adding more detailed commit description');
    }

    if (diff.files.some(file => file.filename.includes('test'))) {
      pros.push('Includes test file changes');
    } else {
      advice.push('Consider adding tests for new functionality');
    }

    const summary = `This commit changes ${diff.files.length} files with ${diff.summary.functionChanges} function modifications. ${diff.summary.totalAdditions} lines added, ${diff.summary.totalDeletions} lines removed.`;

    return { pros, cons, advice, summary };
  };

  return (
    <div className="App">
      <div className="container">
        {!result && !isLoading && (
          <UrlInput onAnalyze={analyzeCommit} isLoading={isLoading} />
        )}

        {isLoading && (
          <LoadingSpinner message="Fetching commit data and analyzing..." />
        )}

        {error && (
          <div className="error-container">
            <h2>Error</h2>
            <p className="error-message">{error}</p>
            <button onClick={() => setError(null)} className="retry-btn">
              Try Again
            </button>
          </div>
        )}

        {result && commitInfo && (
          <div>
            <ResultsDisplay result={result} commitInfo={commitInfo} />

            {/* Debug section - show detailed diff analysis */}
            {commitAnalysis && (
              <div className="debug-section">
                <h3>🔍 Debug: Function Changes</h3>
                {commitAnalysis.diff.files.map((file, index) => (
                  <div key={index} className="file-change">
                    <h4>📄 {file.filename} ({file.changeType})</h4>
                    <p>Additions: {file.additions}, Deletions: {file.deletions}</p>
                    {file.functions.length > 0 && (
                      <div>
                        <h5>Functions:</h5>
                        <ul>
                          {file.functions.map((func, funcIndex) => (
                            <li key={funcIndex}>
                              <strong>{func.name}</strong> - {func.changeContext}
                              <br />
                              <small>Lines: {func.lineNumbers.oldStart}-{func.lineNumbers.oldEnd} → {func.lineNumbers.newStart}-{func.lineNumbers.newEnd}</small>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => {
                console.log('🔄 Starting new analysis...');
                setResult(null);
                setCommitInfo(null);
                setCommitAnalysis(null);
                setError(null);
              }}
              className="new-analysis-btn"
            >
              Analyze Another Commit
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
