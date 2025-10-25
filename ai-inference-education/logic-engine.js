// AI Inference Education - Core Logic Engine

class LogicEngine {
    constructor() {
        this.variables = new Set();
    }

    // Parse a formula string into an AST
    parse(formula) {
        formula = formula.trim();

        // Replace common symbols with standardized ones
        formula = formula
            .replace(/→|->|=>/g, '→')
            .replace(/↔|<->|<=>/g, '↔')
            .replace(/∧|&&|AND/g, '∧')
            .replace(/∨|\|\||OR/g, '∨')
            .replace(/¬|~|NOT/g, '¬')
            .replace(/⊤|TRUE/g, '⊤')
            .replace(/⊥|FALSE/g, '⊥');

        return this.parseOr(formula);
    }

    parseOr(formula) {
        const parts = this.splitByOperator(formula, '∨');
        if (parts.length > 1) {
            return {
                type: 'OR',
                left: this.parseAnd(parts[0]),
                right: this.parseOr(parts.slice(1).join('∨'))
            };
        }
        return this.parseAnd(formula);
    }

    parseAnd(formula) {
        const parts = this.splitByOperator(formula, '∧');
        if (parts.length > 1) {
            return {
                type: 'AND',
                left: this.parseImplies(parts[0]),
                right: this.parseAnd(parts.slice(1).join('∧'))
            };
        }
        return this.parseImplies(formula);
    }

    parseImplies(formula) {
        const parts = this.splitByOperator(formula, '→');
        if (parts.length === 2) {
            return {
                type: 'IMPLIES',
                left: this.parseBiconditional(parts[0]),
                right: this.parseBiconditional(parts[1])
            };
        }
        return this.parseBiconditional(formula);
    }

    parseBiconditional(formula) {
        const parts = this.splitByOperator(formula, '↔');
        if (parts.length === 2) {
            return {
                type: 'BICONDITIONAL',
                left: this.parseNot(parts[0]),
                right: this.parseNot(parts[1])
            };
        }
        return this.parseNot(formula);
    }

    parseNot(formula) {
        formula = formula.trim();
        if (formula.startsWith('¬')) {
            return {
                type: 'NOT',
                operand: this.parseNot(formula.substring(1))
            };
        }
        return this.parseAtom(formula);
    }

    parseAtom(formula) {
        formula = formula.trim();

        // Handle parentheses
        if (formula.startsWith('(') && formula.endsWith(')')) {
            return this.parse(formula.substring(1, formula.length - 1));
        }

        // Handle constants
        if (formula === '⊤') return { type: 'TRUE' };
        if (formula === '⊥') return { type: 'FALSE' };

        // Variable
        this.variables.add(formula);
        return { type: 'VAR', name: formula };
    }

    splitByOperator(formula, operator) {
        let depth = 0;
        let parts = [];
        let current = '';

        for (let i = 0; i < formula.length; i++) {
            const char = formula[i];
            if (char === '(') depth++;
            else if (char === ')') depth--;
            else if (char === operator && depth === 0) {
                parts.push(current.trim());
                current = '';
                continue;
            }
            current += char;
        }

        if (current) parts.push(current.trim());
        return parts;
    }

    // Evaluate formula with given variable assignments
    evaluate(ast, assignments) {
        switch (ast.type) {
            case 'TRUE':
                return true;
            case 'FALSE':
                return false;
            case 'VAR':
                return assignments[ast.name] === true;
            case 'NOT':
                return !this.evaluate(ast.operand, assignments);
            case 'AND':
                return this.evaluate(ast.left, assignments) && this.evaluate(ast.right, assignments);
            case 'OR':
                return this.evaluate(ast.left, assignments) || this.evaluate(ast.right, assignments);
            case 'IMPLIES':
                return !this.evaluate(ast.left, assignments) || this.evaluate(ast.right, assignments);
            case 'BICONDITIONAL':
                const leftVal = this.evaluate(ast.left, assignments);
                const rightVal = this.evaluate(ast.right, assignments);
                return leftVal === rightVal;
            default:
                return false;
        }
    }

    // Convert AST to string
    toString(ast) {
        switch (ast.type) {
            case 'TRUE':
                return '⊤';
            case 'FALSE':
                return '⊥';
            case 'VAR':
                return ast.name;
            case 'NOT':
                return '¬' + this.toString(ast.operand);
            case 'AND':
                return '(' + this.toString(ast.left) + ' ∧ ' + this.toString(ast.right) + ')';
            case 'OR':
                return '(' + this.toString(ast.left) + ' ∨ ' + this.toString(ast.right) + ')';
            case 'IMPLIES':
                return '(' + this.toString(ast.left) + ' → ' + this.toString(ast.right) + ')';
            case 'BICONDITIONAL':
                return '(' + this.toString(ast.left) + ' ↔ ' + this.toString(ast.right) + ')';
            default:
                return '';
        }
    }

    // Generate all possible truth assignments for variables
    generateTruthTable(variables) {
        const varArray = Array.from(variables);
        const rows = [];
        const numRows = Math.pow(2, varArray.length);

        for (let i = 0; i < numRows; i++) {
            const assignment = {};
            for (let j = 0; j < varArray.length; j++) {
                assignment[varArray[j]] = Boolean((i >> j) & 1);
            }
            rows.push(assignment);
        }

        return rows;
    }

    // Convert to Conjunctive Normal Form (CNF)
    toCNF(ast) {
        // Step 1: Eliminate biconditionals
        ast = this.eliminateBiconditionals(ast);

        // Step 2: Eliminate implications
        ast = this.eliminateImplications(ast);

        // Step 3: Move negations inward (De Morgan's)
        ast = this.moveNegationsInward(ast);

        // Step 4: Distribute OR over AND
        ast = this.distributeOrOverAnd(ast);

        return ast;
    }

    eliminateBiconditionals(ast) {
        if (ast.type === 'BICONDITIONAL') {
            // α ↔ β becomes (α → β) ∧ (β → α)
            return {
                type: 'AND',
                left: {
                    type: 'IMPLIES',
                    left: this.eliminateBiconditionals(ast.left),
                    right: this.eliminateBiconditionals(ast.right)
                },
                right: {
                    type: 'IMPLIES',
                    left: this.eliminateBiconditionals(ast.right),
                    right: this.eliminateBiconditionals(ast.left)
                }
            };
        }

        if (ast.left) ast.left = this.eliminateBiconditionals(ast.left);
        if (ast.right) ast.right = this.eliminateBiconditionals(ast.right);
        if (ast.operand) ast.operand = this.eliminateBiconditionals(ast.operand);

        return ast;
    }

    eliminateImplications(ast) {
        if (ast.type === 'IMPLIES') {
            // α → β becomes ¬α ∨ β
            return {
                type: 'OR',
                left: {
                    type: 'NOT',
                    operand: this.eliminateImplications(ast.left)
                },
                right: this.eliminateImplications(ast.right)
            };
        }

        if (ast.left) ast.left = this.eliminateImplications(ast.left);
        if (ast.right) ast.right = this.eliminateImplications(ast.right);
        if (ast.operand) ast.operand = this.eliminateImplications(ast.operand);

        return ast;
    }

    moveNegationsInward(ast) {
        if (ast.type === 'NOT') {
            const operand = ast.operand;

            // Double negation
            if (operand.type === 'NOT') {
                return this.moveNegationsInward(operand.operand);
            }

            // De Morgan's laws
            if (operand.type === 'AND') {
                return this.moveNegationsInward({
                    type: 'OR',
                    left: { type: 'NOT', operand: operand.left },
                    right: { type: 'NOT', operand: operand.right }
                });
            }

            if (operand.type === 'OR') {
                return this.moveNegationsInward({
                    type: 'AND',
                    left: { type: 'NOT', operand: operand.left },
                    right: { type: 'NOT', operand: operand.right }
                });
            }
        }

        if (ast.left) ast.left = this.moveNegationsInward(ast.left);
        if (ast.right) ast.right = this.moveNegationsInward(ast.right);
        if (ast.operand) ast.operand = this.moveNegationsInward(ast.operand);

        return ast;
    }

    distributeOrOverAnd(ast) {
        if (ast.type === 'OR') {
            const left = this.distributeOrOverAnd(ast.left);
            const right = this.distributeOrOverAnd(ast.right);

            // (α ∧ β) ∨ γ becomes (α ∨ γ) ∧ (β ∨ γ)
            if (left.type === 'AND') {
                return {
                    type: 'AND',
                    left: this.distributeOrOverAnd({
                        type: 'OR',
                        left: left.left,
                        right: right
                    }),
                    right: this.distributeOrOverAnd({
                        type: 'OR',
                        left: left.right,
                        right: right
                    })
                };
            }

            // α ∨ (β ∧ γ) becomes (α ∨ β) ∧ (α ∨ γ)
            if (right.type === 'AND') {
                return {
                    type: 'AND',
                    left: this.distributeOrOverAnd({
                        type: 'OR',
                        left: left,
                        right: right.left
                    }),
                    right: this.distributeOrOverAnd({
                        type: 'OR',
                        left: left,
                        right: right.right
                    })
                };
            }

            return { type: 'OR', left, right };
        }

        if (ast.left) ast.left = this.distributeOrOverAnd(ast.left);
        if (ast.right) ast.right = this.distributeOrOverAnd(ast.right);
        if (ast.operand) ast.operand = this.distributeOrOverAnd(ast.operand);

        return ast;
    }

    // Extract clauses from CNF formula
    extractClauses(cnf) {
        const clauses = [];
        this.extractClausesHelper(cnf, clauses);
        return clauses;
    }

    extractClausesHelper(ast, clauses) {
        if (ast.type === 'AND') {
            this.extractClausesHelper(ast.left, clauses);
            this.extractClausesHelper(ast.right, clauses);
        } else {
            clauses.push(this.extractLiterals(ast));
        }
    }

    extractLiterals(ast) {
        const literals = [];
        this.extractLiteralsHelper(ast, literals);
        return literals;
    }

    extractLiteralsHelper(ast, literals) {
        if (ast.type === 'OR') {
            this.extractLiteralsHelper(ast.left, literals);
            this.extractLiteralsHelper(ast.right, literals);
        } else if (ast.type === 'NOT' && ast.operand.type === 'VAR') {
            literals.push({ negative: true, variable: ast.operand.name });
        } else if (ast.type === 'VAR') {
            literals.push({ negative: false, variable: ast.name });
        }
    }

    // Resolution algorithm
    resolve(clause1, clause2) {
        // Find complementary literals
        for (let lit1 of clause1) {
            for (let lit2 of clause2) {
                if (lit1.variable === lit2.variable && lit1.negative !== lit2.negative) {
                    // Create resolvent
                    const resolvent = [
                        ...clause1.filter(l => l.variable !== lit1.variable),
                        ...clause2.filter(l => l.variable !== lit2.variable)
                    ];

                    // Remove duplicates
                    const uniqueResolvent = [];
                    const seen = new Set();
                    for (let lit of resolvent) {
                        const key = (lit.negative ? '¬' : '') + lit.variable;
                        if (!seen.has(key)) {
                            seen.add(key);
                            uniqueResolvent.push(lit);
                        }
                    }

                    return {
                        success: true,
                        resolvent: uniqueResolvent,
                        resolvedVariable: lit1.variable
                    };
                }
            }
        }

        return { success: false };
    }

    // Check if knowledge base entails query using resolution
    entails(knowledgeBase, query) {
        // Convert KB and ¬query to CNF
        let kbClauses = [];
        for (let formula of knowledgeBase) {
            const ast = this.parse(formula);
            const cnf = this.toCNF(ast);
            kbClauses.push(...this.extractClauses(cnf));
        }

        // Add negation of query
        const queryAst = this.parse(query);
        const negatedQuery = { type: 'NOT', operand: queryAst };
        const negatedQueryCNF = this.toCNF(negatedQuery);
        kbClauses.push(...this.extractClauses(negatedQueryCNF));

        // Apply resolution
        const steps = [];
        let iteration = 0;
        const maxIterations = 100;

        while (iteration < maxIterations) {
            let newClauses = [];

            for (let i = 0; i < kbClauses.length; i++) {
                for (let j = i + 1; j < kbClauses.length; j++) {
                    const result = this.resolve(kbClauses[i], kbClauses[j]);

                    if (result.success) {
                        steps.push({
                            clause1: kbClauses[i],
                            clause2: kbClauses[j],
                            resolvent: result.resolvent,
                            resolvedVariable: result.resolvedVariable
                        });

                        // Empty clause means contradiction found
                        if (result.resolvent.length === 0) {
                            return {
                                entails: true,
                                steps: steps,
                                message: 'Empty clause derived - KB entails query!'
                            };
                        }

                        // Check if resolvent is new
                        if (!this.clauseExists(result.resolvent, kbClauses) &&
                            !this.clauseExists(result.resolvent, newClauses)) {
                            newClauses.push(result.resolvent);
                        }
                    }
                }
            }

            // No new clauses means no entailment
            if (newClauses.length === 0) {
                return {
                    entails: false,
                    steps: steps,
                    message: 'No new clauses can be derived - KB does not entail query.'
                };
            }

            kbClauses.push(...newClauses);
            iteration++;
        }

        return {
            entails: false,
            steps: steps,
            message: 'Maximum iterations reached without finding empty clause.'
        };
    }

    clauseExists(clause, clauseList) {
        return clauseList.some(existingClause =>
            this.clausesEqual(clause, existingClause)
        );
    }

    clausesEqual(clause1, clause2) {
        if (clause1.length !== clause2.length) return false;

        const set1 = new Set(clause1.map(l => (l.negative ? '¬' : '') + l.variable));
        const set2 = new Set(clause2.map(l => (l.negative ? '¬' : '') + l.variable));

        return set1.size === set2.size && [...set1].every(x => set2.has(x));
    }

    // Format clause for display
    formatClause(clause) {
        if (clause.length === 0) return '⊥ (Empty Clause)';
        return clause.map(lit => (lit.negative ? '¬' : '') + lit.variable).join(' ∨ ');
    }

    // Apply inference rules
    applyModusPonens(premise1, premise2) {
        // premise1: α → β, premise2: α, conclusion: β
        const ast1 = this.parse(premise1);
        const ast2 = this.parse(premise2);

        if (ast1.type === 'IMPLIES' && this.astEquals(ast1.left, ast2)) {
            return {
                success: true,
                conclusion: this.toString(ast1.right)
            };
        }

        return { success: false, message: 'Modus Ponens does not apply' };
    }

    applyAndElimination(premise) {
        const ast = this.parse(premise);

        if (ast.type === 'AND') {
            return {
                success: true,
                conclusions: [
                    this.toString(ast.left),
                    this.toString(ast.right)
                ]
            };
        }

        return { success: false, message: 'And Elimination does not apply' };
    }

    astEquals(ast1, ast2) {
        if (ast1.type !== ast2.type) return false;

        if (ast1.type === 'VAR') return ast1.name === ast2.name;
        if (ast1.type === 'TRUE' || ast1.type === 'FALSE') return true;
        if (ast1.type === 'NOT') return this.astEquals(ast1.operand, ast2.operand);

        return this.astEquals(ast1.left, ast2.left) && this.astEquals(ast1.right, ast2.right);
    }
}

// Export for use in HTML files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LogicEngine;
}
