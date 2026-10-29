use std::fs::{File, OpenOptions};
use std::io::{self, Error, ErrorKind};
use std::path::{Path, PathBuf};
use std::sync::Arc;

#[cfg(windows)]
use std::os::windows::fs::FileExt as WindowsFileExt;

#[cfg(unix)]
use std::os::unix::fs::FileExt as UnixFileExt;

/// Safe cross-platform positional file writer.
///
/// Permits multiple concurrent download tasks to write data to their assigned byte
/// offsets independently without sharing a mutable file cursor.
#[derive(Clone)]
pub struct PositionalFileWriter {
    path: PathBuf,
    file: Arc<File>,
}

impl PositionalFileWriter {
    /// Creates or opens the target file, ensuring parent directories exist,
    /// and pre-allocates the logical size if known.
    pub fn open_or_create(path: &Path, expected_size: Option<u64>) -> io::Result<Self> {
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent)?;
            }
        }

        let file = OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .truncate(false)
            .open(path)?;

        if let Some(size) = expected_size {
            // Pre-allocate logical size. Note: this sets the file size in the filesystem metadata,
            // but does not guarantee all physical sectors are mapped immediately on sparse filesystems.
            let current_len = file.metadata()?.len();
            if current_len < size {
                if let Err(e) = file.set_len(size) {
                    return Err(Error::new(
                        ErrorKind::Other,
                        format!("Failed to pre-allocate file size of {} bytes: {}", size, e),
                    ));
                }
            }
        }

        Ok(Self {
            path: path.to_path_buf(),
            file: Arc::new(file),
        })
    }

    /// Writes a slice of bytes at the specified exact byte offset.
    /// Does not mutate any global file pointer, so multiple threads can write simultaneously.
    pub fn write_at(&self, offset: u64, buf: &[u8]) -> io::Result<usize> {
        if buf.is_empty() {
            return Ok(0);
        }

        #[cfg(windows)]
        {
            let mut total_written = 0;
            while total_written < buf.len() {
                let current_offset = offset + total_written as u64;
                let slice = &buf[total_written..];
                let written = self.file.seek_write(slice, current_offset)?;
                if written == 0 {
                    return Err(Error::new(
                        ErrorKind::WriteZero,
                        "Failed to write bytes to disk (zero bytes written)",
                    ));
                }
                total_written += written;
            }
            Ok(total_written)
        }

        #[cfg(unix)]
        {
            self.file.write_all_at(buf, offset)?;
            Ok(buf.len())
        }

        #[cfg(not(any(windows, unix)))]
        {
            // Fallback for uncommon platforms using parking_lot Mutex
            use std::io::{Seek, SeekFrom, Write};
            // In case of fallback, synchronize cursor
            static FALLBACK_LOCK: parking_lot::Mutex<()> = parking_lot::Mutex::new(());
            let _guard = FALLBACK_LOCK.lock();
            let mut file = &*self.file;
            file.seek(SeekFrom::Start(offset))?;
            file.write_all(buf)?;
            Ok(buf.len())
        }
    }

    /// Flushes OS buffers to physical disk storage.
    pub fn sync(&self) -> io::Result<()> {
        self.file.sync_all()
    }

    pub fn path(&self) -> &Path {
        &self.path
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_positional_write_out_of_order() {
        let temp_dir = std::env::temp_dir();
        let test_file = temp_dir.join(format!("test_hdm_pos_{}.bin", uuid::Uuid::new_v4()));

        let writer = PositionalFileWriter::open_or_create(&test_file, Some(20)).expect("Create file");

        // Write chunk 2 at offset 10..15
        writer.write_at(10, b"WORLD").expect("Write chunk 2");
        // Write chunk 1 at offset 0..5
        writer.write_at(0, b"HELLO").expect("Write chunk 1");
        // Write chunk 3 at offset 15..20
        writer.write_at(15, b"12345").expect("Write chunk 3");
        // Write chunk at offset 5..10
        writer.write_at(5, b"__--_").expect("Write middle");

        writer.sync().expect("Sync");

        let content = std::fs::read(&test_file).expect("Read back");
        assert_eq!(&content[0..5], b"HELLO");
        assert_eq!(&content[5..10], b"__--_");
        assert_eq!(&content[10..15], b"WORLD");
        assert_eq!(&content[15..20], b"12345");

        let _ = std::fs::remove_file(&test_file);
    }
}
