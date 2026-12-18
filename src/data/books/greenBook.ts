// src/data/books/greenBook.ts
// Index of "A Practical Guide to Quantitative Finance Interviews" (Xinfeng Zhou, 1st ed.).
// Built from the book's table of contents: titles and printed page numbers only, no book content.
// The PDF itself is NEVER bundled: the user loads their own copy (stored in IndexedDB).

export interface BookSection { id: string; title: string; page: number; problems: [title: string, page: number][] }
export interface BookChapter { id: string; title: string; page: number; sections: BookSection[] }
export interface BookIndex {
  id: string
  title: string
  author: string
  pdfPageOffset: number // pdfPage = printedPage + pdfPageOffset (verified: PDF 17 = p.1, PDF 121 = p.105, PDF 205 = p.189)
  pdfPageCount: number
  lastPrintedPage: number
  chapters: BookChapter[]
}

export const GREEN_BOOK: BookIndex = {
  id: 'green-book',
  title: 'A Practical Guide to Quantitative Finance Interviews',
  author: 'Xinfeng Zhou',
  pdfPageOffset: 16,
  pdfPageCount: 213,
  lastPrintedPage: 197,
  chapters: [
    { id: '1', title: 'General Principles', page: 1, sections: [
      { id: '1', title: 'General Principles', page: 1, problems: [
        ['Build a broad knowledge base', 1], ['Practice your interview skills', 1], ['Listen carefully', 2], ['Speak your mind', 2], ['Make reasonable assumptions', 2]] },
    ] },
    { id: '2', title: 'Brain Teasers', page: 3, sections: [
      { id: '2.1', title: 'Problem Simplification', page: 3, problems: [['Screwy pirates', 3], ['Tiger and sheep', 4]] },
      { id: '2.2', title: 'Logic Reasoning', page: 5, problems: [['River crossing', 5], ['Birthday problem', 5], ['Card game', 6], ['Burning ropes', 7], ['Defective ball', 7], ['Trailing zeros', 9], ['Horse race', 9], ['Infinite sequence', 10]] },
      { id: '2.3', title: 'Thinking Out of the Box', page: 10, problems: [['Box packing', 10], ['Calendar cubes', 11], ['Door to offer', 12], ['Message delivery', 13], ['Last ball', 13], ['Light switches', 14], ['Quant salary', 15]] },
      { id: '2.4', title: 'Application of Symmetry', page: 15, problems: [['Coin piles', 15], ['Mislabeled bags', 16], ['Wise men', 17]] },
      { id: '2.5', title: 'Series Summation', page: 17, problems: [['Clock pieces', 18], ['Missing integers', 18], ['Counterfeit coins I', 19]] },
      { id: '2.6', title: 'The Pigeon Hole Principle', page: 20, problems: [['Matching socks', 21], ['Handshakes', 21], ['Have we met before?', 21], ['Ants on a square', 22], ['Counterfeit coins II', 22]] },
      { id: '2.7', title: 'Modular Arithmetic', page: 23, problems: [['Prisoner problem', 24], ['Division by 9', 25], ['Chameleon colors', 26]] },
      { id: '2.8', title: 'Math Induction', page: 27, problems: [['Coin split problem', 27], ['Chocolate bar problem', 28], ['Race track', 29]] },
      { id: '2.9', title: 'Proof by Contradiction', page: 31, problems: [['Irrational number', 31], ['Rainbow hats', 31]] },
    ] },
    { id: '3', title: 'Calculus and Linear Algebra', page: 33, sections: [
      { id: '3.1', title: 'Limits and Derivatives', page: 33, problems: [['Basics of derivatives', 33], ['Maximum and minimum', 34], ["L'Hospital's rule", 35]] },
      { id: '3.2', title: 'Integration', page: 36, problems: [['Basics of integration', 36], ['Applications of integration', 38], ['Expected value using integration', 40]] },
      { id: '3.3', title: 'Partial Derivatives and Multiple Integrals', page: 40, problems: [] },
      { id: '3.4', title: 'Important Calculus Methods', page: 41, problems: [["Taylor's series", 41], ["Newton's method", 44], ['Lagrange multipliers', 45]] },
      { id: '3.5', title: 'Ordinary Differential Equations', page: 46, problems: [['Separable differential equations', 47], ['First-order linear differential equations', 47], ['Homogeneous linear equations', 48], ['Nonhomogeneous linear equations', 49]] },
      { id: '3.6', title: 'Linear Algebra', page: 50, problems: [['Vectors', 50], ['QR decomposition', 52], ['Determinant, eigenvalue and eigenvector', 53], ['Positive semidefinite/definite matrix', 56], ['LU decomposition and Cholesky decomposition', 57]] },
    ] },
    { id: '4', title: 'Probability Theory', page: 59, sections: [
      { id: '4.1', title: 'Basic Probability Definitions and Set Operations', page: 59, problems: [['Coin toss game', 61], ['Card game', 61], ['Drunk passenger', 62], ['N points on a circle', 63]] },
      { id: '4.2', title: 'Combinatorial Analysis', page: 64, problems: [['Poker hands', 65], ['Hopping rabbit', 66], ['Screwy pirates 2', 67], ['Chess tournament', 68], ['Application letters', 69], ['Birthday problem', 71], ['100th digit', 71], ['Cubic of integer', 72]] },
      { id: '4.3', title: "Conditional Probability and Bayes' formula", page: 72, problems: [['Boys and girls', 73], ['All-girl world?', 74], ['Unfair coin', 74], ['Fair probability from an unfair coin', 75], ['Dart game', 75], ['Birthday line', 76], ['Dice order', 78], ['Monty Hall problem', 78], ['Amoeba population', 79], ['Candies in a jar', 79], ['Coin toss game', 80], ['Russian roulette series', 81], ['Aces', 82], ["Gambler's ruin problem", 83], ['Basketball scores', 84], ['Cars on road', 85]] },
      { id: '4.4', title: 'Discrete and Continuous Distributions', page: 86, problems: [['Meeting probability', 88], ['Probability of triangle', 89], ['Property of Poisson process', 90], ['Moments of normal distribution', 91]] },
      { id: '4.5', title: 'Expected Value, Variance & Covariance', page: 92, problems: [['Connecting noodles', 93], ['Optimal hedge ratio', 94], ['Dice game', 94], ['Card game', 95], ['Sum of random variables', 95], ['Coupon collection', 97], ['Joint default probability', 98]] },
      { id: '4.6', title: 'Order Statistics', page: 99, problems: [['Expected value of max and min', 99], ['Correlation of max and min', 100], ['Random ants', 102]] },
    ] },
    { id: '5', title: 'Stochastic Process and Stochastic Calculus', page: 105, sections: [
      { id: '5.1', title: 'Markov Chain', page: 105, problems: [["Gambler's ruin problem", 107], ['Dice question', 108], ['Coin triplets', 109], ['Color balls', 113]] },
      { id: '5.2', title: 'Martingale and Random walk', page: 115, problems: [['Drunk man', 116], ['Dice game', 117], ['Ticket line', 117], ['Coin sequence', 119]] },
      { id: '5.3', title: 'Dynamic Programming', page: 121, problems: [['Dynamic programming (DP) algorithm', 122], ['Dice game', 123], ['World series', 123], ['Dynamic dice game', 126], ['Dynamic card game', 127]] },
      { id: '5.4', title: 'Brownian Motion and Stochastic Calculus', page: 129, problems: [['Brownian motion', 129], ['Stopping time/ first passage time', 131], ["Ito's lemma", 135]] },
    ] },
    { id: '6', title: 'Finance', page: 137, sections: [
      { id: '6.1', title: 'Option Pricing', page: 137, problems: [['Price direction of options', 137], ['Put-call parity', 138], ['American v.s. European options', 139], ['Black-Scholes-Merton differential equation', 142], ['Black-Scholes formula', 143]] },
      { id: '6.2', title: 'The Greeks', page: 149, problems: [['Delta', 149], ['Gamma', 152], ['Theta', 154], ['Vega', 156]] },
      { id: '6.3', title: 'Option Portfolios and Exotic Options', page: 158, problems: [['Bull spread', 159], ['Straddle', 159], ['Binary options', 160], ['Exchange options', 161]] },
      { id: '6.4', title: 'Other Finance Questions', page: 163, problems: [['Portfolio optimization', 163], ['Value at risk', 164], ['Duration and convexity', 165], ['Forward and futures', 167], ['Interest rate models', 168]] },
    ] },
    { id: '7', title: 'Algorithms and Numerical Methods', page: 171, sections: [
      { id: '7.1', title: 'Algorithms', page: 171, problems: [['Number swap', 172], ['Unique elements', 173], ["Horner's algorithm", 174], ['Moving average', 174], ['Sorting algorithm', 174], ['Random permutation', 176], ['Search algorithm', 177], ['Fibonacci numbers', 179], ['Maximum contiguous subarray', 180]] },
      { id: '7.2', title: 'The Power of Two', page: 182, problems: [['Power of 2?', 182], ['Multiplication by 7', 182], ['Probability simulation', 182], ['Poisonous wine', 183]] },
      { id: '7.3', title: 'Numerical Methods', page: 184, problems: [['Monte Carlo simulation', 184], ['Finite difference method', 189]] },
    ] },
  ],
}

// Stable problem id: `${sectionId}:${index}` (titles repeat across sections, e.g. "Card game").
export const problemId = (sectionId: string, i: number) => `${sectionId}:${i}`
