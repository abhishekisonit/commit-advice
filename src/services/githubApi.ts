import axios from 'axios';
import type { AxiosResponse } from 'axios';
import type { ParsedGitHubUrl } from '../utils/urlParser';
import { diffParser } from './diffParser';
import type { ParsedDiff } from './diffParser';

export interface GitHubCommit {
    sha: string;
    commit: {
        message: string;
        author: {
            name: string;
            email: string;
            date: string;
        };
    };
    files: GitHubFile[];
}

export interface GitHubFile {
    filename: string;
    status: 'added' | 'modified' | 'removed' | 'renamed';
    additions: number;
    deletions: number;
    changes: number;
    patch?: string;
}

export interface GitHubApiError {
    message: string;
    status: number;
    rateLimitRemaining?: number;
    rateLimitReset?: number;
}

export interface CommitAnalysis {
    commit: GitHubCommit;
    diff: ParsedDiff;
}

export interface FileContent {
    filename: string;
    content: string;
    sha: string;
}

class GitHubApiService {
    private baseUrl = 'https://api.github.com';
    private token: string | null = null;

    setToken(token: string | null) {
        console.log('🔑 Setting GitHub token:', token ? '***' + token.slice(-4) : 'none');
        this.token = token;
    }

    private getHeaders() {
        const headers: Record<string, string> = {
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'CommitAdvice-App'
        };

        if (this.token) {
            headers['Authorization'] = `token ${this.token}`;
        }

        console.log('📋 Request headers:', headers);
        return headers;
    }

    private handleResponse<T>(response: AxiosResponse<T>): T {
        // Store rate limit info
        const remaining = response.headers['x-ratelimit-remaining'];
        const reset = response.headers['x-ratelimit-reset'];

        console.log('📊 Rate limit info:', {
            remaining: remaining,
            reset: reset ? new Date(Number(reset) * 1000).toLocaleString() : 'unknown'
        });

        if (remaining === '0') {
            console.error('⏰ Rate limit exceeded!');
            throw new Error(`Rate limit exceeded. Reset at ${new Date(Number(reset) * 1000).toLocaleString()}`);
        }

        console.log('✅ API response successful');
        return response.data;
    }

    private handleError(error: any): never {
        console.error('💥 GitHub API error:', {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
            url: error.config?.url
        });

        if (error.response) {
            const { status, data } = error.response;

            switch (status) {
                case 401:
                    throw new Error('Unauthorized. Please check your GitHub token.');
                case 403:
                    if (data?.message?.includes('rate limit exceeded')) {
                        throw new Error('Rate limit exceeded. Please provide a GitHub token for higher limits (5000 requests/hour vs 60 requests/hour).');
                    }
                    throw new Error('Forbidden. Rate limit exceeded or no access to repository.');
                case 404:
                    throw new Error('Repository or commit not found.');
                case 422:
                    throw new Error('Invalid commit SHA format.');
                default:
                    throw new Error(`GitHub API error: ${data?.message || 'Unknown error'}`);
            }
        }

        throw new Error('Network error. Please check your connection.');
    }

    private downloadSourceCode(filename: string, content: string, commitSha?: string) {
        // Create content with diff markers and commit info
        let fileContent = '';

        if (commitSha) {
            fileContent += `// Source code at commit: ${commitSha}\n`;
            fileContent += `// File: ${filename}\n`;
            fileContent += `// Downloaded by CommitAdvice App\n`;
            fileContent += `// ${new Date().toISOString()}\n`;
            fileContent += `// ==========================================\n\n`;
        }

        fileContent += content;

        const blob = new Blob([fileContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filename}_at_commit_${commitSha || 'unknown'}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log('💾 Downloaded source code for:', filename, 'at commit:', commitSha);
    }

    private downloadDiff(diffText: string, commitSha: string, filesChanged: number) {
        // Create diff content with markers
        let diffContent = '';
        diffContent += `// Diff for commit: ${commitSha}\n`;
        diffContent += `// Files changed: ${filesChanged}\n`;
        diffContent += `// Downloaded by CommitAdvice App\n`;
        diffContent += `// ${new Date().toISOString()}\n`;
        diffContent += `// ==========================================\n\n`;
        diffContent += diffText;

        const blob = new Blob([diffContent], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `diff_commit_${commitSha}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log('💾 Downloaded diff for commit:', commitSha);
    }

    async getCommit(parsedUrl: ParsedGitHubUrl): Promise<GitHubCommit> {
        try {
            const url = `${this.baseUrl}/repos/${parsedUrl.owner}/${parsedUrl.repo}/commits/${parsedUrl.commitSha}`;
            console.log('🌐 Making GitHub API request to:', url);

            const response = await axios.get<GitHubCommit>(url, {
                headers: this.getHeaders()
            });

            console.log('📥 Raw API response:', {
                status: response.status,
                statusText: response.statusText,
                dataKeys: Object.keys(response.data || {})
            });

            return this.handleResponse(response);
        } catch (error) {
            this.handleError(error);
        }
    }

    async getCommitDiff(parsedUrl: ParsedGitHubUrl): Promise<string> {
        try {
            const url = `${this.baseUrl}/repos/${parsedUrl.owner}/${parsedUrl.repo}/commits/${parsedUrl.commitSha}`;
            console.log('🌐 Fetching commit diff from:', url);

            const response = await axios.get(url, {
                headers: {
                    ...this.getHeaders(),
                    'Accept': 'application/vnd.github.v3.diff'
                }
            });

            console.log('📥 Diff response received, length:', response.data?.length || 0);
            return response.data as string;
        } catch (error) {
            this.handleError(error);
        }
    }

    async getFileContent(parsedUrl: ParsedGitHubUrl, filename: string): Promise<FileContent | null> {
        try {
            const url = `${this.baseUrl}/repos/${parsedUrl.owner}/${parsedUrl.repo}/contents/${filename}`;
            console.log('🌐 Fetching file content:', filename);

            const response = await axios.get(url, {
                headers: this.getHeaders(),
                params: {
                    ref: parsedUrl.commitSha
                }
            });

            const data = this.handleResponse(response);

            // Decode base64 content using browser-compatible method
            const content = atob(data.content);

            console.log('📄 File content fetched, length:', content.length);
            console.log('📄 File content preview (first 500 chars):');
            console.log('='.repeat(50));
            console.log(content.substring(0, 500));
            console.log('='.repeat(50));

            // Log the full source code at the commit
            console.log('📄 FULL SOURCE CODE AT COMMIT:');
            console.log('='.repeat(80));
            console.log(content);
            console.log('='.repeat(80));

            // Download source code to file
            this.downloadSourceCode(filename, content, parsedUrl.commitSha);

            return {
                filename,
                content,
                sha: data.sha
            };
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log('⚠️ File not found:', filename);
                return null;
            }
            this.handleError(error);
        }
    }

    async getCommitWithDiff(parsedUrl: ParsedGitHubUrl): Promise<CommitAnalysis> {
        console.log('🔄 Fetching commit data and diff...');

        try {
            // Fetch both commit data and diff in parallel
            const [commitData, diffText] = await Promise.all([
                this.getCommit(parsedUrl),
                this.getCommitDiff(parsedUrl)
            ]);

            console.log('📊 Commit data fetched:', {
                sha: commitData.sha,
                message: commitData.commit.message,
                filesCount: commitData.files.length
            });

            console.log('📄 Diff text fetched, length:', diffText.length);

            // Fetch file contents for enhanced analysis
            console.log('📄 Fetching file contents for enhanced function detection...');
            const fileContents: FileContent[] = [];

            // Only fetch contents for modified files (not deleted ones)
            const filesToFetch = commitData.files.filter(file => file.status !== 'removed');

            for (const file of filesToFetch) {
                try {
                    const content = await this.getFileContent(parsedUrl, file.filename);
                    if (content) {
                        fileContents.push(content);
                        console.log('✅ Fetched content for:', file.filename);
                    }
                } catch (error) {
                    console.log('⚠️ Could not fetch content for:', file.filename, error);
                }
            }

            console.log('📄 Total file contents fetched:', fileContents.length);

            // Parse the diff to extract function-level changes with file contents
            console.log('🔍 Parsing diff for function-level changes with file contents...');
            const parsedDiff = diffParser.parseDiff(diffText, fileContents);

            console.log('✅ Diff parsing completed:', {
                files: parsedDiff.files.length,
                functionChanges: parsedDiff.summary.functionChanges,
                totalAdditions: parsedDiff.summary.totalAdditions,
                totalDeletions: parsedDiff.summary.totalDeletions
            });

            // Download source code and diff
            this.downloadDiff(diffText, parsedUrl.commitSha, commitData.files.length);

            return {
                commit: commitData,
                diff: parsedDiff
            };
        } catch (error) {
            console.error('💥 Error fetching commit with diff:', error);
            throw error;
        }
    }

    async checkRepositoryAccess(parsedUrl: ParsedGitHubUrl): Promise<boolean> {
        try {
            const url = `${this.baseUrl}/repos/${parsedUrl.owner}/${parsedUrl.repo}`;
            console.log('🔍 Checking repository access:', url);

            await axios.get(url, { headers: this.getHeaders() });
            console.log('✅ Repository access confirmed');
            return true;
        } catch (error: any) {
            if (error.response?.status === 404) {
                console.log('❌ Repository not found');
                return false;
            }
            throw error;
        }
    }
}

export const githubApi = new GitHubApiService();
