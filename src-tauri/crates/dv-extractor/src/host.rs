//! Which addresses belong to this computer or to the local network.
//!
//! This looks at the address only: a public name that resolves to a local address, or a public
//! server that redirects to one, is not detected.

use url::Url;

/// This computer and the local network: loopback, private, link-local and carrier-grade NAT
/// addresses, names without a dot and the suffixes reserved for local use.
pub fn is_private_host(url: &Url) -> bool {
    let Some(host) = url.host_str() else {
        return true;
    };
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    let ip = host.trim_start_matches('[').trim_end_matches(']');
    let private_v4 = |ip: std::net::Ipv4Addr| {
        let [a, b, ..] = ip.octets();
        ip.is_private()
            || ip.is_loopback()
            || ip.is_unspecified()
            || ip.is_link_local()
            || ip.is_broadcast()
            || (a == 100 && (64..128).contains(&b))
            || (a == 198 && (18..20).contains(&b))
    };
    // IPv4 addresses inside IPv6 ones: mapped, compatible and NAT64.
    let embedded_v4 = |ip: std::net::Ipv6Addr| {
        let nat64 = ip.segments().starts_with(&[0x64, 0xff9b, 0, 0, 0, 0]);
        if nat64 {
            ip.octets().last_chunk::<4>().map(|last| (*last).into())
        } else {
            ip.to_ipv4()
        }
    };
    match ip.parse::<std::net::IpAddr>() {
        Ok(std::net::IpAddr::V4(ip)) => private_v4(ip),
        Ok(std::net::IpAddr::V6(ip)) => {
            ip.is_loopback()
                || ip.is_unspecified()
                || ip.is_unique_local()
                || ip.is_unicast_link_local()
                || (ip.segments()[0] & 0xffc0) == 0xfec0
                || embedded_v4(ip).is_some_and(private_v4)
        }
        Err(_) => {
            !host.contains('.')
                || [".localhost", ".local", ".lan", ".internal", ".home.arpa"]
                    .iter()
                    .any(|suffix| host.ends_with(suffix))
        }
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, reason = "test")]

    use super::*;

    #[test]
    fn local_and_public_hosts() {
        let private = |url: &str| is_private_host(&Url::parse(url).unwrap());
        for local in [
            "http://127.0.0.1:8080/x",
            "http://0.0.0.0/",
            "http://[::1]/",
            "http://localhost/",
            "http://app.localhost/",
            "http://192.168.1.1/",
            "http://10.0.0.2/",
            "http://169.254.1.1/",
            "http://[fe80::1]/",
            "http://[::ffff:192.168.1.1]/",
            "http://nas/",
            "http://printer.local/",
        ] {
            assert!(private(local), "{local}");
        }
        for public in [
            "https://video.example/",
            "http://8.8.8.8/",
            "http://[2606:4700::1]/",
        ] {
            assert!(!private(public), "{public}");
        }
    }
}
