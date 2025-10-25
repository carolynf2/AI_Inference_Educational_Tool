// Proof Builder - Manages resolution proofs and validation

class ProofBuilder {
    constructor(logicEngine) {
        this.engine = logicEngine;
        this.premises = [];
        this.derivedClauses = [];
        this.proofSteps = [];
        this.goal = null;
        this.clauses = []; // All clauses (premises + derived)
        this.clauseIdCounter = 0;
    }

    // Initialize with premises and goal
    initialize(premisesArray, goalFormula = null) {
        this.premises = [];
        this.derivedClauses = [];
        this.proofSteps = [];
        this.clauses = [];
        this.clauseIdCounter = 0;
        this.goal = goalFormula;

        // Convert premises to CNF and extract clauses
        premisesArray.forEach((formula, index) => {
            try {
                const ast = this.engine.parse(formula);
                const cnf = this.engine.toCNF(ast);
                const extractedClauses = this.engine.extractClauses(cnf);

                extractedClauses.forEach(clause => {
                    const clauseObj = {
                        id: this.clauseIdCounter++,
                        literals: clause,
                        formula: formula,
                        type: 'premise',
                        sourceFormula: formula,
                        derivedFrom: []
                    };
                    this.premises.push(clauseObj);
                    this.clauses.push(clauseObj);
                });
            } catch (error) {
                console.error(`Error parsing premise "${formula}":`, error);
            }
        });

        // If goal is provided, negate it and add to clauses
        if (goalFormula) {
            try {
                const goalAst = this.engine.parse(goalFormula);
                const negatedGoal = { type: 'NOT', operand: goalAst };
                const cnf = this.engine.toCNF(negatedGoal);
                const extractedClauses = this.engine.extractClauses(cnf);

                extractedClauses.forEach(clause => {
                    const clauseObj = {
                        id: this.clauseIdCounter++,
                        literals: clause,
                        formula: `¬(${goalFormula})`,
                        type: 'negated-goal',
                        sourceFormula: goalFormula,
                        derivedFrom: []
                    };
                    this.clauses.push(clauseObj);
                });
            } catch (error) {
                console.error(`Error parsing goal "${goalFormula}":`, error);
            }
        }

        console.log(`Initialized proof builder with ${this.clauses.length} clauses`);
    }

    // Get all current clauses
    getAllClauses() {
        return this.clauses;
    }

    // Get clause by ID
    getClauseById(id) {
        return this.clauses.find(c => c.id === id);
    }

    // Attempt to resolve two clauses
    resolve(clauseId1, clauseId2) {
        const clause1 = this.getClauseById(clauseId1);
        const clause2 = this.getClauseById(clauseId2);

        if (!clause1 || !clause2) {
            return {
                success: false,
                message: 'One or both clauses not found'
            };
        }

        // Use engine to perform resolution
        const result = this.engine.resolve(clause1.literals, clause2.literals);

        if (!result.success) {
            return {
                success: false,
                message: 'No complementary literals found',
                clause1: clause1,
                clause2: clause2
            };
        }

        // Check if this resolvent already exists
        const existingClause = this.clauses.find(c =>
            this.engine.clausesEqual(c.literals, result.resolvent)
        );

        if (existingClause) {
            return {
                success: true,
                duplicate: true,
                message: 'Resolvent already exists',
                clause1: clause1,
                clause2: clause2,
                resolvent: existingClause,
                resolvedVariable: result.resolvedVariable
            };
        }

        // Create new derived clause
        const newClause = {
            id: this.clauseIdCounter++,
            literals: result.resolvent,
            formula: this.engine.formatClause(result.resolvent),
            type: 'derived',
            sourceFormula: `Resolved from C${clause1.id} and C${clause2.id}`,
            derivedFrom: [clause1.id, clause2.id],
            resolvedVariable: result.resolvedVariable
        };

        this.derivedClauses.push(newClause);
        this.clauses.push(newClause);

        // Record proof step
        const step = {
            stepNumber: this.proofSteps.length + 1,
            clause1: clause1,
            clause2: clause2,
            resolvent: newClause,
            resolvedVariable: result.resolvedVariable,
            timestamp: Date.now()
        };
        this.proofSteps.push(step);

        // Check if empty clause
        const isEmptyClause = result.resolvent.length === 0;

        return {
            success: true,
            duplicate: false,
            resolvent: newClause,
            clause1: clause1,
            clause2: clause2,
            resolvedVariable: result.resolvedVariable,
            isEmptyClause: isEmptyClause,
            message: isEmptyClause ? 'Empty clause derived! Proof complete!' : 'Resolvent added successfully'
        };
    }

    // Check if proof is complete
    isProofComplete() {
        // Check if empty clause exists
        return this.clauses.some(c => c.literals.length === 0);
    }

    // Get proof steps
    getProofSteps() {
        return this.proofSteps;
    }

    // Validate a sequence of resolutions
    validateProofSequence(resolutionSequence) {
        // Reset derived clauses
        const originalClauses = [...this.premises];
        this.clauses = [...this.premises];
        this.derivedClauses = [];
        this.proofSteps = [];

        let valid = true;
        const errors = [];

        resolutionSequence.forEach((step, index) => {
            const result = this.resolve(step.clause1Id, step.clause2Id);

            if (!result.success) {
                valid = false;
                errors.push({
                    step: index + 1,
                    message: result.message
                });
            }
        });

        return {
            valid: valid,
            errors: errors,
            isComplete: this.isProofComplete()
        };
    }

    // Find possible resolutions from current clauses
    findPossibleResolutions() {
        const possibilities = [];

        for (let i = 0; i < this.clauses.length; i++) {
            for (let j = i + 1; j < this.clauses.length; j++) {
                const result = this.engine.resolve(
                    this.clauses[i].literals,
                    this.clauses[j].literals
                );

                if (result.success) {
                    // Check if resolvent is new
                    const isNew = !this.clauses.some(c =>
                        this.engine.clausesEqual(c.literals, result.resolvent)
                    );

                    if (isNew) {
                        possibilities.push({
                            clause1: this.clauses[i],
                            clause2: this.clauses[j],
                            resolvent: result.resolvent,
                            resolvedVariable: result.resolvedVariable,
                            isEmptyClause: result.resolvent.length === 0
                        });
                    }
                }
            }
        }

        return possibilities;
    }

    // Get hint for next step
    getHint() {
        const possibilities = this.findPossibleResolutions();

        if (possibilities.length === 0) {
            return {
                hasHint: false,
                message: 'No more resolutions possible. Either proof is complete or KB does not entail the goal.'
            };
        }

        // Prioritize resolutions that lead to empty clause
        const emptyClausePath = possibilities.find(p => p.isEmptyClause);
        if (emptyClausePath) {
            return {
                hasHint: true,
                message: `Try resolving Clause ${emptyClausePath.clause1.id} with Clause ${emptyClausePath.clause2.id} to derive the empty clause!`,
                clause1: emptyClausePath.clause1,
                clause2: emptyClausePath.clause2,
                priority: 'high'
            };
        }

        // Otherwise, suggest the first possibility
        const suggestion = possibilities[0];
        return {
            hasHint: true,
            message: `Try resolving Clause ${suggestion.clause1.id} with Clause ${suggestion.clause2.id} on variable ${suggestion.resolvedVariable}`,
            clause1: suggestion.clause1,
            clause2: suggestion.clause2,
            resolvedVariable: suggestion.resolvedVariable,
            priority: 'medium'
        };
    }

    // Check if two clauses can be resolved
    canResolve(clauseId1, clauseId2) {
        const clause1 = this.getClauseById(clauseId1);
        const clause2 = this.getClauseById(clauseId2);

        if (!clause1 || !clause2) return false;

        const result = this.engine.resolve(clause1.literals, clause2.literals);
        return result.success;
    }

    // Find complementary literals between two clauses
    findComplementaryLiterals(clauseId1, clauseId2) {
        const clause1 = this.getClauseById(clauseId1);
        const clause2 = this.getClauseById(clauseId2);

        if (!clause1 || !clause2) return [];

        const complementary = [];

        clause1.literals.forEach(lit1 => {
            clause2.literals.forEach(lit2 => {
                if (lit1.variable === lit2.variable && lit1.negative !== lit2.negative) {
                    complementary.push({
                        variable: lit1.variable,
                        literal1: lit1,
                        literal2: lit2
                    });
                }
            });
        });

        return complementary;
    }

    // Generate proof summary
    getProofSummary() {
        return {
            totalClauses: this.clauses.length,
            premises: this.premises.length,
            derivedClauses: this.derivedClauses.length,
            proofSteps: this.proofSteps.length,
            isComplete: this.isProofComplete(),
            goal: this.goal,
            efficiency: this.calculateEfficiency()
        };
    }

    // Calculate efficiency rating
    calculateEfficiency() {
        const steps = this.proofSteps.length;
        if (steps === 0) return 'No steps taken';
        if (steps <= 3) return 'Excellent';
        if (steps <= 6) return 'Good';
        if (steps <= 10) return 'Fair';
        return 'Could be improved';
    }

    // Reset proof to initial state
    reset() {
        this.clauses = [...this.premises];
        if (this.goal) {
            // Re-add negated goal
            const goalAst = this.engine.parse(this.goal);
            const negatedGoal = { type: 'NOT', operand: goalAst };
            const cnf = this.engine.toCNF(negatedGoal);
            const extractedClauses = this.engine.extractClauses(cnf);

            extractedClauses.forEach(clause => {
                const existing = this.clauses.find(c =>
                    c.type === 'negated-goal' && c.sourceFormula === this.goal
                );
                if (!existing) {
                    this.clauses.push({
                        id: this.clauseIdCounter++,
                        literals: clause,
                        formula: `¬(${this.goal})`,
                        type: 'negated-goal',
                        sourceFormula: this.goal,
                        derivedFrom: []
                    });
                }
            });
        }
        this.derivedClauses = [];
        this.proofSteps = [];
    }

    // Undo last step
    undoLastStep() {
        if (this.proofSteps.length === 0) {
            return {
                success: false,
                message: 'No steps to undo'
            };
        }

        const lastStep = this.proofSteps.pop();
        const lastClause = lastStep.resolvent;

        // Remove from clauses
        this.clauses = this.clauses.filter(c => c.id !== lastClause.id);

        // Remove from derived clauses
        this.derivedClauses = this.derivedClauses.filter(c => c.id !== lastClause.id);

        return {
            success: true,
            message: 'Last step undone',
            removedClause: lastClause
        };
    }

    // Export proof as text
    exportProof() {
        let text = '=== RESOLUTION PROOF ===\n\n';

        text += 'PREMISES:\n';
        this.premises.forEach(p => {
            text += `  C${p.id}: ${p.formula} = ${this.engine.formatClause(p.literals)}\n`;
        });

        if (this.goal) {
            text += `\nGOAL: ${this.goal}\n`;
            text += `NEGATED GOAL: ¬(${this.goal})\n`;
        }

        text += '\nPROOF STEPS:\n';
        this.proofSteps.forEach((step, index) => {
            text += `\nStep ${index + 1}:\n`;
            text += `  Resolve: C${step.clause1.id} [${this.engine.formatClause(step.clause1.literals)}]\n`;
            text += `      and: C${step.clause2.id} [${this.engine.formatClause(step.clause2.literals)}]\n`;
            text += `       on: ${step.resolvedVariable}\n`;
            text += `   Result: C${step.resolvent.id} [${this.engine.formatClause(step.resolvent.literals)}]\n`;
        });

        const summary = this.getProofSummary();
        text += '\nSUMMARY:\n';
        text += `  Total Steps: ${summary.proofSteps}\n`;
        text += `  Derived Clauses: ${summary.derivedClauses}\n`;
        text += `  Proof Complete: ${summary.isComplete ? 'YES' : 'NO'}\n`;
        text += `  Efficiency: ${summary.efficiency}\n`;

        return text;
    }

    // Generate visual proof tree data
    generateProofTree() {
        const nodes = [];
        const edges = [];

        // Add all clauses as nodes
        this.clauses.forEach(clause => {
            nodes.push({
                id: clause.id,
                label: `C${clause.id}`,
                formula: this.engine.formatClause(clause.literals),
                type: clause.type,
                level: this.calculateNodeLevel(clause)
            });
        });

        // Add edges based on derivation
        this.derivedClauses.forEach(derived => {
            derived.derivedFrom.forEach(parentId => {
                edges.push({
                    from: parentId,
                    to: derived.id,
                    label: derived.resolvedVariable
                });
            });
        });

        return { nodes, edges };
    }

    // Calculate node level for tree layout
    calculateNodeLevel(clause) {
        if (clause.type === 'premise' || clause.type === 'negated-goal') {
            return 0;
        }

        // Find maximum level of parents
        let maxParentLevel = -1;
        clause.derivedFrom.forEach(parentId => {
            const parent = this.getClauseById(parentId);
            if (parent) {
                const parentLevel = this.calculateNodeLevel(parent);
                maxParentLevel = Math.max(maxParentLevel, parentLevel);
            }
        });

        return maxParentLevel + 1;
    }
}

// Export for use in HTML files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ProofBuilder;
}
