// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let _single_instance = single_instance::claim();
    chronoslearn_lib::run()
}

#[cfg(windows)]
mod single_instance {
    use std::ffi::c_void;
    use std::ptr::null_mut;

    const ERROR_ALREADY_EXISTS: u32 = 183;

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateMutexW(
            lp_mutex_attributes: *mut c_void,
            b_initial_owner: i32,
            lp_name: *const u16,
        ) -> *mut c_void;
        fn CloseHandle(h_object: *mut c_void) -> i32;
        fn GetLastError() -> u32;
    }

    pub struct Guard(*mut c_void);

    pub fn claim() -> Guard {
        let name = "Local\\ChronosLearn.SingleInstance";
        let wide_name = name.encode_utf16().chain(std::iter::once(0)).collect::<Vec<_>>();
        let handle = unsafe { CreateMutexW(null_mut(), 1, wide_name.as_ptr()) };

        if handle.is_null() || unsafe { GetLastError() } == ERROR_ALREADY_EXISTS {
            std::process::exit(0);
        }

        Guard(handle)
    }

    impl Drop for Guard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    CloseHandle(self.0);
                }
            }
        }
    }
}

#[cfg(not(windows))]
mod single_instance {
    pub struct Guard;

    pub fn claim() -> Guard {
        Guard
    }
}
