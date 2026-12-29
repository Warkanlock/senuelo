//! Connection guard for disposable examples, tests and benchmarks only.

use senuelo_postgres::postgres::{config::Host, Config};
use std::net::IpAddr;

pub fn config(url: &str) -> Result<Config, &'static str> {
    let config: Config = url.parse().map_err(|_| "Invalid SENUELO_POSTGRES_URL")?;
    let [Host::Tcp(host)] = config.get_hosts() else {
        return Err("Specify one loopback IP address");
    };
    if !config.get_hostaddrs().is_empty()
        || !host.parse::<IpAddr>().is_ok_and(|ip| ip.is_loopback())
    {
        return Err("Use a loopback IP address without hostaddr");
    }
    Ok(config)
}
