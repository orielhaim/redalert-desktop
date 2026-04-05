const std = @import("std");

pub fn build(b: *std.Build) void {
    const target = b.standardTargetOptions(.{});
    const optimize = b.standardOptimizeOption(.{});

    const lib = b.addLibrary(.{
        .name = "redalert_audio",
        .linkage = .dynamic,
        .root_module = b.createModule(.{
            .target = target,
            .optimize = optimize,
            .link_libc = true,
        }),
    });

    lib.root_module.addCSourceFile(.{
        .file = b.path("native/redalert_audio.c"),
        .flags = &.{
            "-std=c11",
        },
    });

    lib.root_module.addIncludePath(b.path("native"));

    switch (target.result.os.tag) {
        .linux => {
            lib.linkSystemLibrary("m");
            lib.linkSystemLibrary("pthread");
            lib.linkSystemLibrary("dl");
        },
        .macos => {},
        .windows => {},
        else => {},
    }

    b.installArtifact(lib);
}