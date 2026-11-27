use std::env;
use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::process::Command;
use std::thread;

struct Asset {
    path: &'static str,
    content_type: &'static str,
    body: &'static [u8],
}

static ASSETS: &[Asset] = &[
    Asset {
        path: "/index.html",
        content_type: "text/html; charset=utf-8",
        body: include_bytes!("../index.html"),
    },
    Asset {
        path: "/styles.css",
        content_type: "text/css; charset=utf-8",
        body: include_bytes!("../styles.css"),
    },
    Asset {
        path: "/data/seed-embedded.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../data/seed-embedded.js"),
    },
    Asset {
        path: "/data/library.seed.json",
        content_type: "application/json; charset=utf-8",
        body: include_bytes!("../data/library.seed.json"),
    },
    Asset {
        path: "/data/recipes.json",
        content_type: "application/json; charset=utf-8",
        body: include_bytes!("../data/recipes.json"),
    },
    Asset {
        path: "/data/categories.json",
        content_type: "application/json; charset=utf-8",
        body: include_bytes!("../data/categories.json"),
    },
    Asset {
        path: "/js/storage.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/storage.js"),
    },
    Asset {
        path: "/js/variables.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/variables.js"),
    },
    Asset {
        path: "/js/adapters.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/adapters.js"),
    },
    Asset {
        path: "/js/composer.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/composer.js"),
    },
    Asset {
        path: "/js/recipes.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/recipes.js"),
    },
    Asset {
        path: "/js/linter.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/linter.js"),
    },
    Asset {
        path: "/js/rewrite.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/rewrite.js"),
    },
    Asset {
        path: "/js/diff.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/diff.js"),
    },
    Asset {
        path: "/js/seed.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/seed.js"),
    },
    Asset {
        path: "/js/library.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/library.js"),
    },
    Asset {
        path: "/js/export.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/export.js"),
    },
    Asset {
        path: "/js/open.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/open.js"),
    },
    Asset {
        path: "/js/ui.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/ui.js"),
    },
    Asset {
        path: "/js/forge-view.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/forge-view.js"),
    },
    Asset {
        path: "/js/library-view.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/library-view.js"),
    },
    Asset {
        path: "/js/app.js",
        content_type: "application/javascript; charset=utf-8",
        body: include_bytes!("../js/app.js"),
    },
];

fn main() {
    let port = parse_port_arg().unwrap_or(0u16);
    let listener = match TcpListener::bind(("127.0.0.1", port)) {
        Ok(l) => l,
        Err(e) => {
            eprintln!("خطأ: تعذّر بدء الخادم المحلي على 127.0.0.1:{port}: {e}");
            std::process::exit(1);
        }
    };

    let addr = match listener.local_addr() {
        Ok(a) => a,
        Err(e) => {
            eprintln!("خطأ: تعذّر قراءة عنوان الخادم: {e}");
            std::process::exit(1);
        }
    };

    let url = format!("http://127.0.0.1:{}/index.html", addr.port());
    println!("PromptCraft يعمل على: {url}");
    println!("اضغط Ctrl+C للإيقاف.");

    if let Err(e) = open_browser(&url) {
        eprintln!("تنبيه: تعذّر فتح المتصفح تلقائياً ({e}). افتح الرابط يدوياً: {url}");
    }

    for stream in listener.incoming() {
        match stream {
            Ok(stream) => {
                thread::spawn(|| {
                    if let Err(e) = handle_client(stream) {
                        eprintln!("تنبيه: فشل التعامل مع طلب: {e}");
                    }
                });
            }
            Err(e) => {
                eprintln!("تنبيه: فشل قبول اتصال: {e}");
            }
        }
    }
}

fn parse_port_arg() -> Option<u16> {
    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        if arg == "--port" {
            let value = args.next()?;
            return value.parse::<u16>().ok();
        }
        if let Some(value) = arg.strip_prefix("--port=") {
            return value.parse::<u16>().ok();
        }
    }
    None
}

fn handle_client(mut stream: TcpStream) -> std::io::Result<()> {
    let mut buf = [0u8; 8192];
    let n = stream.read(&mut buf)?;
    if n == 0 {
        return Ok(());
    }

    let request = String::from_utf8_lossy(&buf[..n]);
    let mut parts = request.lines().next().unwrap_or("").split_whitespace();
    let method = parts.next().unwrap_or("");
    let raw_path = parts.next().unwrap_or("/");

    if method != "GET" && method != "HEAD" {
        return write_response(&mut stream, "405 Method Not Allowed", "text/plain; charset=utf-8", b"Method Not Allowed", method == "HEAD");
    }

    let path = sanitize_path(raw_path);
    let Some(path) = path else {
        return write_response(&mut stream, "400 Bad Request", "text/plain; charset=utf-8", b"Bad Request", method == "HEAD");
    };

    let lookup = if path == "/" { "/index.html" } else { path.as_str() };

    if let Some(asset) = ASSETS.iter().find(|a| a.path == lookup) {
        return write_response(&mut stream, "200 OK", asset.content_type, asset.body, method == "HEAD");
    }

    // Fallback: serve index.html for unknown top-level navigation is NOT done;
    // we only serve known embedded assets to avoid hiding missing-file errors.
    let body = b"404 Not Found";
    write_response(&mut stream, "404 Not Found", "text/plain; charset=utf-8", body, method == "HEAD")
}

fn sanitize_path(raw_path: &str) -> Option<String> {
    let path_only = raw_path.split('?').next().unwrap_or("/");
    let decoded = percent_decode(path_only)?;

    if !decoded.starts_with('/') {
        return None;
    }
    if decoded.contains('\\') {
        return None;
    }

    // Normalize and reject traversal.
    let mut segments: Vec<&str> = Vec::new();
    for seg in decoded.split('/') {
        if seg.is_empty() || seg == "." {
            continue;
        }
        if seg == ".." {
            if segments.pop().is_none() {
                return None;
            }
            continue;
        }
        segments.push(seg);
    }

    let mut normalized = String::from("/");
    normalized.push_str(&segments.join("/"));
    Some(normalized)
}

fn percent_decode(input: &str) -> Option<String> {
    let bytes = input.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'%' => {
                if i + 2 >= bytes.len() {
                    return None;
                }
                let hi = hex_val(bytes[i + 1])?;
                let lo = hex_val(bytes[i + 2])?;
                out.push((hi << 4) | lo);
                i += 3;
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8(out).ok()
}

fn hex_val(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

fn write_response(
    stream: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
    head_only: bool,
) -> std::io::Result<()> {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(header.as_bytes())?;
    if !head_only {
        stream.write_all(body)?;
    }
    stream.flush()
}

fn open_browser(url: &str) -> std::io::Result<()> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map(|_| ())
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(url).spawn().map(|_| ())
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        Command::new("xdg-open").arg(url).spawn().map(|_| ())
    }
}
