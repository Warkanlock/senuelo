//! External comparisons. A passing check can confirm a documented mismatch.

use senuelo_verification::{entries, is_subsequence};
use std::{env, fs, path::PathBuf};

fn read_fixture(name: &str) -> String {
    let root = env::var_os("SENUELO_FIXTURES").expect("use tools/verification/check.sh");
    fs::read_to_string(PathBuf::from(root).join(name)).expect("read verified fixture")
}

fn transcript() -> String {
    let raw = read_fixture("transcript.txt");
    assert!(raw.is_ascii());
    assert_eq!(raw.len(), 20_306);
    assert_eq!(raw.matches("\r\n").count(), 12);
    assert_eq!(raw.lines().count(), 13);
    assert!(!raw.ends_with('\n'));
    raw
}

#[test]
#[ignore = "run tools/verification/check.sh with the verified external fixtures"]
fn input_list_omits_twelve_periods() {
    let raw = transcript();
    let lines: Vec<_> = raw.lines().collect();
    let input = lines[1]
        .split_once(": \"")
        .unwrap()
        .1
        .strip_suffix('"')
        .unwrap();
    let items = entries(lines[5]).expect("character list on line 6");
    assert_eq!(input.len(), 621);
    assert_eq!(input.matches('.').count(), 12);
    assert_eq!(items.len(), 634);
    assert_eq!(items.iter().filter(|v| v.is_empty()).count(), 25);
    assert_eq!(items.concat(), input.replace('.', ""));
}

#[test]
#[ignore = "run tools/verification/check.sh with the verified external fixtures"]
fn archived_output_matches_its_character_list() {
    let raw = transcript();
    let lines: Vec<_> = raw.lines().collect();
    let items = entries(lines[9]).expect("character list on line 10");
    assert_eq!(items.len(), 633);
    assert_eq!(lines[10].len(), 633);
    assert_eq!(items.concat(), lines[10]);
}

#[test]
#[ignore = "run tools/verification/check.sh with the verified external fixtures"]
fn archived_duration_matches_the_number_reported_on_page_1782() {
    assert_eq!(transcript().lines().nth(12).unwrap(), "3.09700012207");
}

#[test]
#[ignore = "run tools/verification/check.sh with the verified external fixtures"]
fn paper_proceedings_contain_the_recorded_duration() {
    let page = read_fixture("1782.txt");
    assert!(page.contains(transcript().lines().nth(12).unwrap()));
}

#[test]
#[ignore = "run tools/verification/check.sh with the verified external fixtures"]
fn paper_printed_output_is_five_bytes_shorter_than_the_archive() {
    let page = read_fixture("1783.txt");
    let block: Vec<_> = page.lines().take(23).collect();
    assert_eq!(block.len(), 23);
    assert!(block[..22].iter().all(|line| line.len() == 28));
    assert_eq!(block[22].len(), 12);
    let printed = block.concat();
    let raw = transcript();
    let archived = raw.lines().nth(10).unwrap();
    assert_eq!(archived.len() - printed.len(), 5);
    assert!(is_subsequence(printed.as_bytes(), archived.as_bytes()));
}
