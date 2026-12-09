using WazzufJobs.Tests.Infrastructure;

namespace WazzufJobs.Tests;

/// <summary>
/// The CI guard (#2): with WAZZUF_TEST_REQUIRE_SQLSERVER=1 an unreachable SQL Server must fail the relational tests,
/// never skip them; without it local runs keep skipping them.
/// </summary>
public class SqlServerRequirementTests
{
    [Theory]
    [InlineData("1")]
    [InlineData("true")]
    [InlineData("TRUE")]
    [InlineData(" 1 ")]
    public void Require_setting_is_on_for_1_or_true(string value) =>
        Assert.True(SqlServerTestEnvironment.IsRequired(value));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("0")]
    [InlineData("false")]
    [InlineData("yes")]
    public void Require_setting_is_off_otherwise(string? value) =>
        Assert.False(SqlServerTestEnvironment.IsRequired(value));

    [Fact]
    public void Unreachable_server_skips_only_when_not_required()
    {
        Assert.Equal(SqlServerTestEnvironment.SkipReason, SqlServerTestEnvironment.SkipReasonFor(available: false, required: false));
        Assert.Null(SqlServerTestEnvironment.SkipReasonFor(available: false, required: true));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Reachable_server_always_runs(bool required) =>
        Assert.Null(SqlServerTestEnvironment.SkipReasonFor(available: true, required));

    [Fact]
    public void Unreachable_error_names_the_setting() =>
        Assert.Contains(SqlServerTestEnvironment.RequireVariable, SqlServerTestEnvironment.Unreachable().Message);
}
