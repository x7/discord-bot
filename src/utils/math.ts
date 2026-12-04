const functions: Record<string, (n: number) => number> = {
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    abs: Math.abs,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    log: Math.log10,
    ln: Math.log
};

const constants: Record<string, number> = {
    pi: Math.PI,
    e: Math.E
};

const binary: Record<string, (a: number, b: number) => number> = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "%": (a, b) => a % b
};

const TOKEN = /\s*((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]+|[-+*/%^()])/gy;

function tokenize(input: string) {
    const src = input.toLowerCase().replace(/×|x(?=\s*[\d(.])/g, "*").replace(/÷/g, "/").replace(/(\d),(?=\d{3})/g, "$1").trim();
    const tokens: string[] = [];
    let pos = 0;
    let match: RegExpExecArray | null;

    TOKEN.lastIndex = 0;

    while((match = TOKEN.exec(src))) {
        tokens.push(match[1]);
        pos = TOKEN.lastIndex;
    }

    const rest = src.slice(pos).trim();

    if(rest) {
        throw new Error(`Don't know what \`${rest[0]}\` is`);
    }

    return tokens;
}

class Parser {
    private pos = 0;

    constructor(private tokens: string[]) {}

    run() {
        const value = this.expression();

        if(this.pos < this.tokens.length) {
            throw new Error(`Unexpected \`${this.tokens[this.pos]}\``);
        }

        return value;
    }

    private peek() {
        return this.tokens[this.pos];
    }

    private next() {
        return this.tokens[this.pos++];
    }

    private chain(ops: string[], operand: () => number) {
        let value = operand();

        while(ops.includes(this.peek())) {
            const op = this.next();
            value = binary[op](value, operand());
        }

        return value;
    }

    private expression(): number {
        return this.chain(["+", "-"], () => this.term());
    }

    private term(): number {
        return this.chain(["*", "/", "%"], () => this.unary());
    }

    private unary(): number {
        if(this.peek() === "-" || this.peek() === "+") {
            const sign = this.next() === "-" ? -1 : 1;

            return sign * this.unary();
        }

        return this.power();
    }

    private power(): number {
        const base = this.primary();

        if(this.peek() !== "^") {
            return base;
        }

        this.next();

        return base ** this.unary();
    }

    private primary(): number {
        const tok = this.next();

        if(tok === undefined) {
            throw new Error("Expression ends too early");
        }

        if(tok === "(") {
            return this.group();
        }

        if(/^[\d.]/.test(tok)) {
            return Number(tok);
        }

        if(tok in constants) {
            return constants[tok];
        }

        if(tok in functions && this.next() === "(") {
            return functions[tok](this.group());
        }

        throw new Error(`Don't know what \`${tok}\` is`);
    }

    private group() {
        const value = this.expression();

        if(this.next() !== ")") {
            throw new Error("Missing a closing `)`");
        }

        return value;
    }
}

export function evaluate(input: string) {
    const result = new Parser(tokenize(input)).run();

    if(!Number.isFinite(result)) {
        throw new Error("That doesn't give a real number");
    }

    return Number(result.toPrecision(12));
}
