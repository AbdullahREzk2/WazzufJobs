using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using WazzufJobs.DAL.Persistence;

namespace WazzufJobs.Tests.Infrastructure;

/// <summary>
/// Same pipeline as <see cref="ApiFactory"/>, backed by a THROWAWAY database on a local SQL Server
/// (needed for relational behaviour such as transactions, ExecuteDelete and concurrency). The database is
/// uniquely named "<see cref="DatabasePrefix"/>*", built by applying the EF migrations (Baseline_v2, including its seed
/// data and the audit trigger) and dropped on dispose; the drop is refused for any database without that prefix.
/// No other database is touched.
/// Connection: env WAZZUF_TEST_SQLSERVER or "Server=.;Trusted_Connection=True;TrustServerCertificate=True".
/// Unreachable server: the relational tests are skipped, or fail when WAZZUF_TEST_REQUIRE_SQLSERVER=1 (CI).
/// </summary>
public class SqlServerApiFactory : ApiFactory
{
    public static string ServerConnection =>
        Environment.GetEnvironmentVariable("WAZZUF_TEST_SQLSERVER")
        ?? "Server=.;Trusted_Connection=True;TrustServerCertificate=True;Connect Timeout=5";

    private readonly string _connectionString;

    /// <summary>Prefix of the throwaway database name; must start with "WazzufJobs_" and end with "Test_".</summary>
    protected virtual string DatabasePrefix => "WazzufJobs_ApiTest_";

    public SqlServerApiFactory()
    {
        var builder = new SqlConnectionStringBuilder(ServerConnection)
        {
            InitialCatalog = $"{DatabasePrefix}{Guid.NewGuid():N}"
        };
        _connectionString = builder.ConnectionString;

        if (!SqlServerFactAttribute.IsAvailable)
        {
            if (SqlServerTestEnvironment.Required)
                throw SqlServerTestEnvironment.Unreachable(); // CI: fail, never skip
            return; // tests using this factory are skipped
        }

        // schema + HasData seed (roles, role permissions, categories, platform state) before the host starts
        using var context = new ApplicationDBContext(Options());
        PrepareDatabase(context);
    }

    /// <summary>Builds the throwaway database. Default: apply all migrations, exactly as a deployment would.</summary>
    protected virtual void PrepareDatabase(ApplicationDBContext context) => context.Database.Migrate();

    public string ConnectionString => _connectionString;

    protected override void ConfigureDatabase(IServiceCollection services) =>
        services.AddDbContext<ApplicationDBContext>(o => o.UseSqlServer(_connectionString, sql => sql.EnableRetryOnFailure()));

    protected DbContextOptions<ApplicationDBContext> Options() =>
        new DbContextOptionsBuilder<ApplicationDBContext>().UseSqlServer(_connectionString).Options;

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (!disposing || !SqlServerFactAttribute.IsAvailable) return;

        using var context = new ApplicationDBContext(Options());
        if (context.Database.GetDbConnection().Database.StartsWith(DatabasePrefix, StringComparison.Ordinal))
            context.Database.EnsureDeleted();
    }
}

/// <summary>The Phase C0 relational test host (database prefix unchanged: "WazzufJobs_C0Test_").</summary>
public class SqlServerC0Factory : SqlServerApiFactory
{
    protected override string DatabasePrefix => "WazzufJobs_C0Test_";
}

/// <summary>
/// Decides whether relational tests may be skipped. By default an unreachable SQL Server skips them (local runs without
/// a server). With env <see cref="RequireVariable"/>=1 (set in CI) they are NOT skipped: they run and fail, and the
/// SQL Server test hosts throw <see cref="Unreachable"/>, so a missing server can never produce a green run.
/// </summary>
public static class SqlServerTestEnvironment
{
    public const string RequireVariable = "WAZZUF_TEST_REQUIRE_SQLSERVER";

    public const string SkipReason = "Local SQL Server not reachable (set WAZZUF_TEST_SQLSERVER to run relational tests).";

    /// <summary>True when <see cref="RequireVariable"/> is "1" or "true" (case-insensitive).</summary>
    public static bool Required => IsRequired(Environment.GetEnvironmentVariable(RequireVariable));

    public static bool IsRequired(string? value) =>
        value?.Trim() is { } v && (v == "1" || v.Equals("true", StringComparison.OrdinalIgnoreCase));

    /// <summary>The skip reason for a relational test, or null when it must run.</summary>
    public static string? SkipReasonFor(bool available, bool required) => available || required ? null : SkipReason;

    public static InvalidOperationException Unreachable() =>
        new($"{RequireVariable} is set but SQL Server is not reachable via WAZZUF_TEST_SQLSERVER: {SqlServerFactAttribute.UnavailableReason}");
}

/// <summary>A fact that is skipped (not failed) when no local SQL Server is reachable, unless SQL Server is required.</summary>
public sealed class SqlServerFactAttribute : FactAttribute
{
    public static bool IsAvailable => Available.Value is null;

    /// <summary>Why the connection attempt failed (null when SQL Server is reachable).</summary>
    public static string? UnavailableReason => Available.Value;

    private static readonly Lazy<string?> Available = new(() =>
    {
        try
        {
            using var connection = new SqlConnection(SqlServerApiFactory.ServerConnection);
            connection.Open();
            return null;
        }
        catch (Exception ex)
        {
            return ex.Message;
        }
    });

    public SqlServerFactAttribute() =>
        Skip = SqlServerTestEnvironment.SkipReasonFor(IsAvailable, SqlServerTestEnvironment.Required);
}

/// <summary>A theory that is skipped (not failed) when no local SQL Server is reachable, unless SQL Server is required.</summary>
public sealed class SqlServerTheoryAttribute : TheoryAttribute
{
    public SqlServerTheoryAttribute() =>
        Skip = SqlServerTestEnvironment.SkipReasonFor(SqlServerFactAttribute.IsAvailable, SqlServerTestEnvironment.Required);
}
