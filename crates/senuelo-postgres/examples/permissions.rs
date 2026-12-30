//! Run with `bash scripts/permissions.sh`. Each process gets one PostgreSQL login.
#[path = "../support/local.rs"]
mod local;

use senuelo::{v2::rows::Policy, MasterKey, CODE_LEN};
use senuelo_postgres::{
    postgres::{error::SqlState, Client, IsolationLevel, NoTls},
    rows,
};
use std::io::Read;

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const FIELD: &[u8] = b"tenant/7/order/84/pickup-phone";
const PHONE: &[u8] = b"+12025550142";

fn main() -> Result<()> {
    let url =
        std::env::var("SENUELO_POSTGRES_URL").map_err(|_| "Run bash scripts/permissions.sh")?;
    let mut db = local::config(&url)?.connect(NoTls)?;
    db.batch_execute("SET search_path = pg_catalog, public")?;
    let login = db.query_one("SELECT current_user", &[])?;
    match login.get::<_, &str>(0) {
        "writer" => write_order(&mut db, &read_key()?),
        "reporter" => report(&mut db),
        "messenger" => read_phone(&mut db, &read_key()?),
        _ => Err("Expected a demo login".into()),
    }
}

fn read_key() -> Result<MasterKey> {
    let mut encoded = [0; 64];
    std::io::stdin().read_exact(&mut encoded)?;
    let mut bytes = [0; 32];
    hex::decode_to_slice(encoded, &mut bytes)?;
    Ok(MasterKey::new(bytes))
}

fn require_denial(db: &mut Client, sql: &str) -> Result<()> {
    match db.batch_execute(sql) {
        Err(e) if e.code() == Some(&SqlState::INSUFFICIENT_PRIVILEGE) => Ok(()),
        Err(e) => Err(e.into()),
        Ok(()) => Err(format!("PostgreSQL unexpectedly allowed {sql}").into()),
    }
}

fn write_order(db: &mut Client, key: &MasterKey) -> Result<()> {
    let field = Policy::new(3)?.seal(
        key,
        FIELD,
        PHONE,
        &[b"+12025550173", b"+12025550126", b"+12025550191"],
    )?;
    let mut tx = db.transaction()?;
    rows::insert(&mut tx, &field)?;
    tx.execute(
        "INSERT INTO orders (id, amount, phone_ref) VALUES (84, 120, $1)",
        &[&field.code.as_slice()],
    )?;
    tx.commit()?;
    require_denial(db, "SELECT id FROM orders")?;
    require_denial(db, "SELECT amount FROM orders")?;
    check_protected_columns(db)?;
    println!("Writer saved order 84 and four encrypted rows. Reads denied.");
    Ok(())
}

fn report(db: &mut Client) -> Result<()> {
    let order = db.query_one("SELECT id, amount FROM orders", &[])?;
    let id: i32 = order.get("id");
    let amount: i32 = order.get("amount");
    assert_eq!((id, amount), (84, 120));
    check_protected_columns(db)?;
    println!("Reporter read order {id} for ${amount}. Reference and encrypted rows denied.");
    Ok(())
}

fn check_protected_columns(db: &mut Client) -> Result<()> {
    require_denial(db, "SELECT phone_ref FROM orders")?;
    require_denial(db, "SELECT id FROM field_values")?;
    require_denial(db, "SELECT slot FROM field_values")
}

fn read_phone(db: &mut Client, key: &MasterKey) -> Result<()> {
    require_denial(db, "SELECT amount FROM orders")?;
    require_denial(db, "DELETE FROM orders WHERE false")?;
    require_denial(db, "DELETE FROM field_values WHERE false")?;
    let mut tx = db
        .build_transaction()
        .isolation_level(IsolationLevel::RepeatableRead)
        .read_only(true)
        .start()?;
    let row = tx.query_one("SELECT phone_ref FROM orders WHERE id = 84", &[])?;
    let reference: &[u8] = row.try_get(0)?;
    let code: &[u8; CODE_LEN] = reference.try_into()?;
    let policy = Policy::new(3)?;
    assert!(rows::resolve(
        &mut tx,
        key,
        policy,
        b"tenant/7/order/85/pickup-phone",
        code
    )
    .is_err());
    let phone = rows::resolve(&mut tx, key, policy, FIELD, code)?;
    tx.commit()?;
    assert_eq!(phone, PHONE);
    println!(
        "Messenger recovered the phone for order 84. Order 85 failed. Amount and deletes denied."
    );
    Ok(())
}
