use std::io::{self, Read};

use promptcraft::{generate_prompt, PromptInput};

fn main() {
    let mut raw = String::new();
    io::stdin()
        .read_to_string(&mut raw)
        .expect("تعذّرت قراءة المدخل من stdin");

    let input: PromptInput = serde_json::from_str(&raw).unwrap_or_else(|_| PromptInput {
        raw_idea: raw.clone(),
        feature: "prompt".to_string(),
        mode: "analytical".to_string(),
        level: "advanced".to_string(),
        model: "generic".to_string(),
    });

    let output = generate_prompt(input);
    println!(
        "{}",
        serde_json::to_string_pretty(&output).expect("تعذّر توليد JSON")
    );
}
