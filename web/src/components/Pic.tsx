interface Props {
    src: string | null;
    name: string;
    size: number;
    square?: boolean;
}

export function Pic({ src, name, size, square }: Props) {
    const cls = square ? "pic square" : "pic";
    const style = { width: size, height: size, fontSize: size * 0.4 };

    if(!src) {
        return <span className={cls} style={style}>{name.slice(0, 1).toUpperCase()}</span>;
    }

    return <img className={cls} style={style} src={src} alt="" />;
}
