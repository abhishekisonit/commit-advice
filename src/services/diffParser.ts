import type { FileContent } from './githubApi';

export interface FunctionChange {
    name: string;
    oldVersion: string;
    newVersion: string;
    changeContext: string;
    lineNumbers: {
        oldStart: number;
        oldEnd: number;
        newStart: number;
        newEnd: number;
    };
}

export interface FileChange {
    filename: string;
    changeType: 'added' | 'modified' | 'removed' | 'renamed';
    functions: FunctionChange[];
    additions: number;
    deletions: number;
}

export interface ParsedDiff {
    files: FileChange[];
    summary: {
        totalFiles: number;
        totalAdditions: number;
        totalDeletions: number;
        functionChanges: number;
    };
}

class DiffParserService {
    private functionPatterns = {
        'javascript': /function\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'typescript': /(export\s+)?(async\s+)?function\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'python': /def\s+(\w+)\s*\([^)]*\)\s*:/g,
        'java': /(public|private|protected)?\s*\w+\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'csharp': /(public|private|protected|internal)?\s*\w+\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'php': /function\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'ruby': /def\s+(\w+)\s*\([^)]*\)\s*/g,
        'go': /func\s+(\w+)\s*\([^)]*\)\s*\{/g,
        'rust': /fn\s+(\w+)\s*\([^)]*\)\s*\{/g
    };

    parseDiff(diffText: string, fileContents?: FileContent[]): ParsedDiff {
        console.log('🔍 Starting diff parsing, length:', diffText.length);
        if (fileContents) {
            console.log('📄 Using file contents for enhanced analysis, files:', fileContents.length);
        }

        const files: FileChange[] = [];
        const fileBlocks = this.splitDiffIntoFiles(diffText);

        console.log('📁 Found', fileBlocks.length, 'file blocks');

        fileBlocks.forEach((block, index) => {
            console.log(`📄 Processing file block ${index + 1}:`, block.substring(0, 100) + '...');

            const fileChange = this.parseFileBlock(block, fileContents);
            if (fileChange) {
                files.push(fileChange);
                console.log('✅ Parsed file:', fileChange.filename, 'with', fileChange.functions.length, 'function changes');
            }
        });

        const summary = {
            totalFiles: files.length,
            totalAdditions: files.reduce((sum, file) => sum + file.additions, 0),
            totalDeletions: files.reduce((sum, file) => sum + file.deletions, 0),
            functionChanges: files.reduce((sum, file) => sum + file.functions.length, 0)
        };

        console.log('📊 Diff parsing summary:', summary);

        return { files, summary };
    }

    private splitDiffIntoFiles(diffText: string): string[] {
        // Split by "diff --git" which indicates a new file
        const fileBlocks = diffText.split('diff --git').filter(block => block.trim());
        console.log('📂 Split diff into', fileBlocks.length, 'file blocks');
        return fileBlocks;
    }

    private parseFileBlock(block: string, fileContents?: FileContent[]): FileChange | null {
        try {
            // Extract filename from the first line
            const lines = block.split('\n');
            const filenameMatch = lines[0]?.match(/a\/(.+)\s+b\/(.+)/);

            if (!filenameMatch) {
                console.log('❌ Could not extract filename from block');
                return null;
            }

            const filename = filenameMatch[1];
            console.log('📄 Parsing file:', filename);

            // Determine change type
            const changeType = this.determineChangeType(block);

            // Get file content if available
            const fileContent = fileContents?.find(fc => fc.filename === filename);
            if (fileContent) {
                console.log('📄 Found file content for:', filename, 'length:', fileContent.content.length);
            }

            // Extract function changes using enhanced detection with file content
            const functions = this.extractFunctionChangesEnhanced(block, filename, fileContent);

            // Count additions and deletions
            const { additions, deletions } = this.countChanges(block);

            return {
                filename,
                changeType,
                functions,
                additions,
                deletions
            };
        } catch (error) {
            console.error('💥 Error parsing file block:', error);
            return null;
        }
    }

    private determineChangeType(block: string): 'added' | 'modified' | 'removed' | 'renamed' {
        if (block.includes('new file mode')) return 'added';
        if (block.includes('deleted file mode')) return 'removed';
        if (block.includes('rename from') || block.includes('rename to')) return 'renamed';
        return 'modified';
    }

    private extractFunctionChangesEnhanced(block: string, filename: string, fileContent?: FileContent): FunctionChange[] {
        console.log('🔍 Extracting function changes for:', filename);

        const functions: FunctionChange[] = [];
        const fileExtension = filename.split('.').pop()?.toLowerCase() || '';
        const pattern = this.functionPatterns[fileExtension as keyof typeof this.functionPatterns];

        if (!pattern) {
            console.log('⚠️ No function pattern found for file extension:', fileExtension);
            return functions;
        }

        // Parse unified diff hunks
        const hunks = this.parseUnifiedHunks(block);
        console.log('📦 Found', hunks.length, 'diff hunks');

        // Extract function names using both diff and file content
        const functionNames = this.extractFunctionNamesEnhanced(block, fileContent, pattern);
        console.log('🔍 Found function names:', functionNames);

        // For each function found, analyze the changes
        functionNames.forEach(functionName => {
            const functionChange = this.analyzeFunctionChangesEnhanced(hunks, functionName, fileExtension, fileContent);
            if (functionChange) {
                functions.push(functionChange);
            }
        });

        console.log('✅ Extracted', functions.length, 'function changes');
        return functions;
    }

    private extractFunctionNamesEnhanced(block: string, fileContent?: FileContent, pattern?: RegExp): string[] {
        const functionNames = new Set<string>();

        // Extract from diff block
        const lines = block.split('\n');
        lines.forEach(line => {
            const cleanLine = line.replace(/^[+\- ]/, '');
            if (pattern) {
                const matches = [...cleanLine.matchAll(pattern)];
                matches.forEach(match => {
                    const functionName = match[1] || match[2] || match[3];
                    if (functionName) {
                        functionNames.add(functionName);
                    }
                });
            }
        });

        // Extract from file content if available
        if (fileContent && pattern) {
            console.log('🔍 Scanning file content for functions...');
            console.log('📄 File content length:', fileContent.content.length);
            console.log('📄 File content preview (first 300 chars):');
            console.log('-'.repeat(40));
            console.log(fileContent.content.substring(0, 300));
            console.log('-'.repeat(40));

            const contentLines = fileContent.content.split('\n');
            console.log('📄 Total lines in file:', contentLines.length);

            contentLines.forEach((line, index) => {
                const matches = [...line.matchAll(pattern)];
                matches.forEach(match => {
                    const functionName = match[1] || match[2] || match[3];
                    if (functionName) {
                        functionNames.add(functionName);
                        console.log(`🔍 Found function in file content at line ${index + 1}:`, functionName);
                    }
                });
            });
        }

        return Array.from(functionNames);
    }

    private parseUnifiedHunks(block: string): Array<{ header: string, lines: string[] }> {
        const hunks: Array<{ header: string, lines: string[] }> = [];
        const lines = block.split('\n');

        let currentHunk: { header: string, lines: string[] } | null = null;

        lines.forEach(line => {
            if (line.startsWith('@@')) {
                if (currentHunk) {
                    hunks.push(currentHunk);
                }
                currentHunk = { header: line, lines: [] };
            } else if (currentHunk) {
                currentHunk.lines.push(line);
            }
        });

        if (currentHunk) {
            hunks.push(currentHunk);
        }

        return hunks;
    }

    private analyzeFunctionChangesEnhanced(hunks: Array<{ header: string, lines: string[] }>, functionName: string, fileExtension: string, fileContent?: FileContent): FunctionChange | null {
        try {
            console.log('🔍 Analyzing changes for function:', functionName);

            let oldLines: string[] = [];
            let newLines: string[] = [];
            let lineNumbers = { oldStart: 0, oldEnd: 0, newStart: 0, newEnd: 0 };

            // Analyze each hunk for this function
            hunks.forEach(hunk => {
                const hunkAnalysis = this.analyzeHunkForFunction(hunk, functionName);
                if (hunkAnalysis) {
                    oldLines.push(...hunkAnalysis.oldLines);
                    newLines.push(...hunkAnalysis.newLines);
                    lineNumbers = hunkAnalysis.lineNumbers;
                }
            });

            // If no changes found in diff, try to extract from file content
            if (oldLines.length === 0 && newLines.length === 0 && fileContent) {
                console.log('🔍 No diff changes found, extracting from file content...');
                const functionFromContent = this.extractFunctionFromContent(fileContent.content, functionName, fileExtension);
                if (functionFromContent) {
                    newLines = functionFromContent.split('\n');
                    console.log('📄 Extracted function from file content, lines:', newLines.length);
                }
            }

            if (oldLines.length === 0 && newLines.length === 0) {
                console.log('⚠️ No changes found for function:', functionName);
                return null;
            }

            const oldVersion = oldLines.length > 0 ? oldLines.join('\n') : `function ${functionName}() { /* old version not available */ }`;
            const newVersion = newLines.length > 0 ? newLines.join('\n') : `function ${functionName}() { /* new version not available */ }`;

            console.log('📄 Function changes detected:', {
                functionName,
                oldLines: oldLines.length,
                newLines: newLines.length,
                lineNumbers
            });

            return {
                name: functionName,
                oldVersion,
                newVersion,
                changeContext: this.generateChangeContext(oldVersion, newVersion),
                lineNumbers
            };
        } catch (error) {
            console.error('💥 Error analyzing function changes:', error);
            return null;
        }
    }

    private extractFunctionFromContent(content: string, functionName: string, fileExtension: string): string | null {
        try {
            const lines = content.split('\n');
            let inFunction = false;
            let braceCount = 0;
            let functionLines: string[] = [];

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Check for function start
                if (line.includes(`function ${functionName}`) ||
                    line.includes(`def ${functionName}`) ||
                    line.includes(`func ${functionName}`) ||
                    line.includes(`fn ${functionName}`)) {
                    inFunction = true;
                    console.log('📍 Found function start in content at line:', i + 1);
                }

                if (inFunction) {
                    functionLines.push(line);

                    // Track braces for function boundaries
                    braceCount += (line.match(/\{/g) || []).length;
                    braceCount -= (line.match(/\}/g) || []).length;

                    // Check if function ended
                    if (braceCount <= 0 && functionLines.length > 1) {
                        console.log('📍 Function end detected in content');
                        break;
                    }
                }
            }

            if (functionLines.length > 0) {
                return functionLines.join('\n');
            }

            return null;
        } catch (error) {
            console.error('💥 Error extracting function from content:', error);
            return null;
        }
    }

    private analyzeHunkForFunction(hunk: { header: string, lines: string[] }, functionName: string): { oldLines: string[], newLines: string[], lineNumbers: any } | null {
        try {
            // Parse the hunk header
            const headerMatch = hunk.header.match(/@@ -(\d+),?(\d+)? \+(\d+),?(\d+)? @@/);
            if (!headerMatch) return null;

            const oldStart = parseInt(headerMatch[1]);
            const oldCount = parseInt(headerMatch[2] || '1');
            const newStart = parseInt(headerMatch[3]);
            const newCount = parseInt(headerMatch[4] || '1');

            const oldLines: string[] = [];
            const newLines: string[] = [];
            let inFunction = false;
            let braceCount = 0;

            // Process each line in the hunk
            hunk.lines.forEach(line => {
                const cleanLine = line.replace(/^[+\- ]/, '');
                const isOldLine = line.startsWith('-');
                const isNewLine = line.startsWith('+');
                const isContextLine = line.startsWith(' ');

                // Check if this line contains the function
                if (cleanLine.includes(`function ${functionName}`) ||
                    cleanLine.includes(`def ${functionName}`) ||
                    cleanLine.includes(`func ${functionName}`) ||
                    cleanLine.includes(`fn ${functionName}`)) {
                    inFunction = true;
                    console.log('📍 Found function start in hunk:', functionName);
                }

                if (inFunction) {
                    // Track braces for function boundaries
                    braceCount += (cleanLine.match(/\{/g) || []).length;
                    braceCount -= (cleanLine.match(/\}/g) || []).length;

                    // Add to appropriate version
                    if (isOldLine || isContextLine) {
                        oldLines.push(cleanLine);
                    }
                    if (isNewLine || isContextLine) {
                        newLines.push(cleanLine);
                    }

                    // Check if function ended
                    if (braceCount <= 0 && oldLines.length + newLines.length > 0) {
                        console.log('📍 Function end detected in hunk');
                        inFunction = false;
                    }
                }
            });

            if (oldLines.length > 0 || newLines.length > 0) {
                return {
                    oldLines,
                    newLines,
                    lineNumbers: {
                        oldStart,
                        oldEnd: oldStart + oldCount - 1,
                        newStart,
                        newEnd: newStart + newCount - 1
                    }
                };
            }

            return null;
        } catch (error) {
            console.error('💥 Error analyzing hunk for function:', error);
            return null;
        }
    }

    private generateChangeContext(oldVersion: string, newVersion: string): string {
        const oldLines = oldVersion.split('\n').length;
        const newLines = newVersion.split('\n').length;

        if (oldLines === 0 && newLines > 0) {
            return 'Function added';
        } else if (oldLines > 0 && newLines === 0) {
            return 'Function removed';
        } else if (newLines > oldLines) {
            return `Function expanded (${oldLines} → ${newLines} lines)`;
        } else if (newLines < oldLines) {
            return `Function reduced (${oldLines} → ${newLines} lines)`;
        } else {
            return 'Function modified';
        }
    }

    private countChanges(block: string): { additions: number, deletions: number } {
        const lines = block.split('\n');
        let additions = 0;
        let deletions = 0;

        lines.forEach(line => {
            if (line.startsWith('+') && !line.startsWith('+++')) additions++;
            if (line.startsWith('-') && !line.startsWith('---')) deletions++;
        });

        return { additions, deletions };
    }
}

export const diffParser = new DiffParserService();
