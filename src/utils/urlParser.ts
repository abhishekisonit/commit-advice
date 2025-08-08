export interface ParsedGitHubUrl {
    owner: string;
    repo: string;
    commitSha: string;
    fullUrl: string;
}

export const parseGitHubUrl = (url: string): ParsedGitHubUrl | null => {
    console.log('🔗 Parsing URL:', url);

    try {
        const urlObj = new URL(url);
        console.log('✅ URL object created, hostname:', urlObj.hostname);

        // Check if it's a GitHub URL
        if (urlObj.hostname !== 'github.com') {
            console.log('❌ Not a GitHub URL, hostname:', urlObj.hostname);
            return null;
        }

        // Parse path: /owner/repo/commit/sha
        const pathParts = urlObj.pathname.split('/').filter(Boolean);
        console.log('📂 Path parts:', pathParts);

        if (pathParts.length !== 4 || pathParts[2] !== 'commit') {
            console.log('❌ Invalid path structure, expected 4 parts with "commit" at index 2');
            return null;
        }

        const [owner, repo, , commitSha] = pathParts;
        console.log('📋 Extracted parts:', { owner, repo, commitSha });

        // Validate commit SHA (should be 40 characters for full SHA, or 7+ for short SHA)
        if (!commitSha || commitSha.length < 7) {
            console.log('❌ Invalid commit SHA, length:', commitSha?.length);
            return null;
        }

        const result = {
            owner,
            repo,
            commitSha,
            fullUrl: url
        };

        console.log('✅ URL parsed successfully:', result);
        return result;
    } catch (error) {
        console.error('💥 Error parsing URL:', error);
        return null;
    }
};

export const validateGitHubUrl = (url: string): boolean => {
    console.log('🔍 Validating GitHub URL:', url);
    const result = parseGitHubUrl(url) !== null;
    console.log('✅ URL validation result:', result);
    return result;
};
